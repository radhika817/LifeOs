import json
import unittest
from langchain_core.messages import AIMessage
from langchain_core.tools import tool

from app.graph import build_agent_graph
from app.schemas import IntentClassification


class MockStructuredRunnable:
    def __init__(self, classification: IntentClassification):
        self.classification = classification

    def invoke(self, _messages):
        return self.classification


class MockChatLLM:
    def __init__(self, classification: IntentClassification, tool_responses: list[AIMessage]):
        self.classification = classification
        self.tool_responses = list(tool_responses)
        self.call_count = 0

    def with_structured_output(self, _schema):
        return MockStructuredRunnable(self.classification)

    def bind_tools(self, _tools):
        return self

    def invoke(self, _messages):
        if self.tool_responses:
            idx = min(self.call_count, len(self.tool_responses) - 1)
            self.call_count += 1
            return self.tool_responses[idx]
        return AIMessage(content="Hello! How can I help you today?")


class AgentGraphTests(unittest.TestCase):
    def test_general_chat_routing(self):
        llm = MockChatLLM(
            IntentClassification(intent="general_chat", reasoning="Greeting"),
            [AIMessage(content="Hi Jessica! Ready to help.")],
        )
        graph = build_agent_graph(llm=llm)
        result = graph.invoke(
            {
                "message": "Hi there!",
                "history": [],
                "user_id": "u1",
                "internal_token": "tok",
                "conversation_id": "c1",
                "trace": [],
            }
        )
        self.assertEqual(result["trace"], ["Orchestrator", "General Responder"])
        self.assertEqual(result["proposed_action_ids"], [])
        self.assertIn("Hi Jessica", result["reply"])

    def test_planner_tool_call_produces_pending_action(self):
        def fake_tools_factory(_token, _conv_id, collected_ids):
            @tool
            def propose_create_task(title: str) -> str:
                """Mock propose_create_task tool."""
                collected_ids.append("act-123")
                return json.dumps({"action_id": "act-123", "summary": f"Create task: {title}"})

            return [propose_create_task]

        llm = MockChatLLM(
            IntentClassification(
                intent="plan_day",
                dates=["2026-12-06"],
                durations_minutes=[120],
                priorities=["high"],
                reasoning="User wants to plan study & coding tasks",
            ),
            [
                AIMessage(
                    content="",
                    tool_calls=[
                        {
                            "name": "propose_create_task",
                            "args": {"title": "Study Computer Networks"},
                            "id": "call_1",
                        }
                    ],
                ),
                AIMessage(content="I scheduled a 2-hour CN study block for you."),
            ],
        )

        graph = build_agent_graph(llm=llm, tools_factory=fake_tools_factory)
        result = graph.invoke(
            {
                "message": "Need to study CN for 2 hours today",
                "history": [],
                "user_id": "u1",
                "internal_token": "tok",
                "conversation_id": "c1",
                "trace": [],
            }
        )

        self.assertEqual(result["trace"], ["Orchestrator", "Planner Agent"])
        self.assertEqual(result["proposed_action_ids"], ["act-123"])
        self.assertIn("confirm", result["reply"].lower())

    def test_planner_respects_max_tool_loop_limit(self):
        def fake_tools_factory(_token, _conv_id, _collected_ids):
            @tool
            def get_tasks() -> str:
                """Mock get_tasks tool."""
                return json.dumps({"tasks": []})

            return [get_tasks]

        infinite_tool_call = AIMessage(
            content="",
            tool_calls=[{"name": "get_tasks", "args": {}, "id": "loop_call"}],
        )
        llm = MockChatLLM(
            IntentClassification(intent="manage_tasks"),
            [infinite_tool_call],
        )

        graph = build_agent_graph(llm=llm, tools_factory=fake_tools_factory, max_iterations=3)
        result = graph.invoke(
            {
                "message": "Check my tasks",
                "history": [],
                "user_id": "u1",
                "internal_token": "tok",
                "conversation_id": "c1",
                "trace": [],
            }
        )

        self.assertEqual(llm.call_count, 3)
        self.assertEqual(result["loop_hit_limit"], True)
        self.assertIn("maximum planning step limit", result["reply"])


if __name__ == "__main__":
    unittest.main()

