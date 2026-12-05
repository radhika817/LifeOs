import os
from typing import Any, Callable, List, TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, StateGraph

from app.agents.orchestrator import run_orchestrator_node
from app.agents.planner import MAX_TOOL_ITERATIONS, run_planner_node
from app.tools.propose_tools import make_propose_tools
from app.tools.read_tools import make_read_tools


class AgentState(TypedDict, total=False):
    message: str
    history: List[dict]
    user_id: str
    internal_token: str
    conversation_id: str
    intent: str
    extracted_params: dict[str, Any]
    planner_reasoning: str
    proposed_action_ids: List[str]
    reply: str
    trace: List[str]
    loop_hit_limit: bool


def get_llm():
    """Single place where the Gemini LLM model name and key are configured."""
    model_name = os.getenv("LLM_MODEL", "gemini-2.5-flash")
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured on AI service")
    return ChatGoogleGenerativeAI(
        model=model_name,
        google_api_key=api_key,
        temperature=0.2,
    )


def build_agent_graph(
    llm=None,
    tools_factory: Callable[[str, str, List[str]], list] | None = None,
    max_iterations: int = MAX_TOOL_ITERATIONS,
):
    """
    Build the explicit LangGraph StateGraph:

        [orchestrator]
              |
        (route_intent)
         /         \\
    [planner]   [general_chat]   (+ placeholder branches: goal, memory, analysis)
        |             |
    [composer]       END
        |
       END
    """
    collected_action_ids: List[str] = []

    def orchestrator_node(state: AgentState) -> dict:
        active_llm = llm or get_llm()
        return run_orchestrator_node(state, active_llm)

    def route_intent(state: AgentState) -> str:
        intent = state.get("intent", "general_chat")
        if intent in ("plan_day", "manage_tasks"):
            return "planner_agent"
        # Placeholder branches for future agents:
        # if intent == "manage_goals": return "goal_agent"
        # if intent == "recall_memory": return "memory_agent"
        # if intent == "analyze_progress": return "analysis_agent"
        return "general_chat"

    def planner_node(state: AgentState) -> dict:
        active_llm = llm or get_llm()
        if tools_factory is not None:
            tools = tools_factory(
                state["internal_token"],
                state["conversation_id"],
                collected_action_ids,
            )
        else:
            tools = make_read_tools(state["internal_token"]) + make_propose_tools(
                state["internal_token"],
                state["conversation_id"],
                collected_action_ids,
            )
        return run_planner_node(state, active_llm, tools, max_iterations=max_iterations)

    def general_chat_node(state: AgentState) -> dict:
        active_llm = llm or get_llm()
        intent = state.get("intent", "general_chat")
        trace = list(state.get("trace", []))
        trace.append("General Responder")

        if intent == "unsupported":
            return {
                "reply": (
                    "I'm focused on helping you plan your day, manage tasks, and stay on top of your goals. "
                    "Try asking me to schedule your study blocks or organize today's tasks!"
                ),
                "proposed_action_ids": [],
                "trace": trace,
            }

        res = active_llm.invoke(
            [
                SystemMessage(
                    content="You are LifeOS, a concise, friendly personal AI operating system assistant."
                ),
                HumanMessage(content=state["message"]),
            ]
        )
        content = res.content if isinstance(res.content, str) else str(res.content)
        return {
            "reply": content,
            "proposed_action_ids": [],
            "trace": trace,
        }

    def composer_node(state: AgentState) -> dict:
        """Final node: composes a friendly reply summarizing proposed actions for confirmation."""
        reasoning = (state.get("planner_reasoning") or "").strip()
        count = len(collected_action_ids)
        if count > 0:
            suffix = (
                f"\n\nI've proposed {count} action{'s' if count != 1 else ''} below — "
                "please review and confirm them to apply to your Planner."
            )
        else:
            suffix = ""

        reply = f"{reasoning}{suffix}".strip() or (
            "I reviewed your schedule and prepared recommendations below."
        )
        return {
            "reply": reply,
            "proposed_action_ids": list(collected_action_ids),
        }

    graph = StateGraph(AgentState)
    graph.add_node("orchestrator", orchestrator_node)
    graph.add_node("planner_agent", planner_node)
    graph.add_node("general_chat", general_chat_node)
    graph.add_node("composer", composer_node)

    graph.set_entry_point("orchestrator")
    graph.add_conditional_edges(
        "orchestrator",
        route_intent,
        {
            "planner_agent": "planner_agent",
            "general_chat": "general_chat",
        },
    )
    graph.add_edge("planner_agent", "composer")
    graph.add_edge("composer", END)
    graph.add_edge("general_chat", END)

    return graph.compile()

