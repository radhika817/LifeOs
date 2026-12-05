import operator
import os
import time
from typing import Annotated, Any, Callable, List, TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, StateGraph
from langgraph.types import Send

from app.agents.analysis import run_analysis_node
from app.agents.goal import run_goal_node
from app.agents.memory import run_memory_node
from app.agents.orchestrator import (
    run_conversation_memory_node,
    run_orchestrator_node,
)
from app.agents.planner import run_planner_node
from app.agents.tool_loop import MAX_TOOL_ITERATIONS
from app.tools.propose_tools import make_propose_tools
from app.tools.read_tools import make_read_tools


def _merge_lists(left: list, right: list) -> list:
    return (left or []) + (right or [])


class AgentState(TypedDict, total=False):
    message: str
    history: List[dict]
    recent_history: List[dict]
    conversation_summary: str
    user_id: str
    internal_token: str
    conversation_id: str
    intents: List[str]
    extracted_params: dict[str, Any]
    memory_preferences: str
    goal_output: str
    memory_output: str
    analysis_output: str
    planner_reasoning: str
    general_output: str
    structured_review: dict[str, Any] | None
    proposed_action_ids: List[str]
    reply: str
    loop_hit_limit: bool
    trace: Annotated[List[dict], _merge_lists]
    agent_errors: Annotated[List[str], _merge_lists]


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
    tools_factory: Callable[[str, str, List[str]], dict] | None = None,
    max_iterations: int = MAX_TOOL_ITERATIONS,
):
    """
    Build the multi-agent LangGraph StateGraph:

      [conversation_memory] -> [orchestrator] -> [memory_prefetch]
                                                       |
                     +----------------+----------------+----------------+
                     | (Send fan-out) | (Send fan-out) | (Send fan-out) |
                     v                v                v                v
               [goal_agent]     [memory_agent]  [analysis_agent]  [general_chat]
                     |                |                |                |
             (if planner needed)      |                |                |
                     v                |                |                |
              [planner_agent]         |                |                |
                     +----------------+----------------+----------------+
                                                       |
                                                       v
                                                 [synthesizer] -> END
    """
    collected_action_ids: List[str] = []

    def _get_tools_map(state: AgentState) -> dict:
        if tools_factory is not None:
            return tools_factory(
                state["internal_token"],
                state["conversation_id"],
                collected_action_ids,
            )
        read_map = make_read_tools(state["internal_token"])
        prop_map = make_propose_tools(
            state["internal_token"],
            state["conversation_id"],
            collected_action_ids,
        )
        return {**read_map, **prop_map}

    def conversation_memory_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        res = run_conversation_memory_node(state)
        dur = int((time.perf_counter() - t0) * 1000)
        return {**res, "trace": [{"node": "Conversation Memory", "duration_ms": dur, "status": "ok"}]}

    def orchestrator_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        active_llm = llm or get_llm()
        res = run_orchestrator_node(state, active_llm)
        dur = int((time.perf_counter() - t0) * 1000)
        return {**res, "trace": [{"node": "Orchestrator", "duration_ms": dur, "status": "ok"}]}

    def memory_prefetch_node(state: AgentState) -> dict:
        """Before planning, retrieve stored user preferences (study time, work hours)."""
        intents = state.get("intents", [])
        if not any(i in intents for i in ("plan_day", "manage_tasks", "manage_goals")):
            return {"memory_preferences": ""}

        t0 = time.perf_counter()
        try:
            tools_map = _get_tools_map(state)
            retrieve_fn = tools_map.get("retrieve_context")
            prefs = retrieve_fn.invoke({"query": "study time work hours preferences"}) if retrieve_fn else ""
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "memory_preferences": str(prefs),
                "trace": [{"node": "Memory Prefetch", "duration_ms": dur, "status": "ok"}],
            }
        except Exception:
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "memory_preferences": "",
                "trace": [{"node": "Memory Prefetch", "duration_ms": dur, "status": "error"}],
            }

    def fan_out_agents(state: AgentState):
        """
        Dispatch independent agents in parallel via LangGraph Send API.
        If both Goal and Planner are needed, run Goal first and then chain to Planner.
        """
        intents = set(state.get("intents", ["general_chat"]))
        sends = []

        needs_goal = "manage_goals" in intents
        needs_planner = "plan_day" in intents or "manage_tasks" in intents
        needs_memory = "memory_query" in intents or "save_memory" in intents
        needs_analysis = "weekly_review" in intents

        if needs_goal:
            sends.append(Send("goal_agent", state))
        elif needs_planner:
            sends.append(Send("planner_agent", state))

        if needs_memory:
            sends.append(Send("memory_agent", state))

        if needs_analysis:
            sends.append(Send("analysis_agent", state))

        if not sends:
            sends.append(Send("general_chat", state))

        return sends

    def route_after_goal(state: AgentState) -> str:
        intents = set(state.get("intents", []))
        if "plan_day" in intents or "manage_tasks" in intents:
            return "planner_agent"
        return "synthesizer"

    def goal_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        try:
            active_llm = llm or get_llm()
            tools_map = _get_tools_map(state)
            goal_tools = [
                tools_map[k]
                for k in (
                    "get_goals",
                    "get_goal_detail",
                    "get_tasks",
                    "propose_create_goal",
                    "propose_add_milestones",
                    "propose_update_goal",
                    "propose_create_task",
                )
                if k in tools_map
            ]
            res = run_goal_node(state, active_llm, goal_tools, max_iterations=max_iterations)
            dur = int((time.perf_counter() - t0) * 1000)
            return {**res, "trace": [{"node": "Goal Agent", "duration_ms": dur, "status": "ok"}]}
        except Exception as exc:
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "goal_output": "",
                "agent_errors": [f"Goal Agent failed: {type(exc).__name__}"],
                "trace": [{"node": "Goal Agent", "duration_ms": dur, "status": "error"}],
            }

    def planner_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        try:
            active_llm = llm or get_llm()
            tools_map = _get_tools_map(state)
            planner_tools = [
                tools_map[k]
                for k in (
                    "get_tasks",
                    "get_goals",
                    "get_habits",
                    "get_today_summary",
                    "propose_create_task",
                    "propose_update_task",
                    "propose_reschedule_tasks",
                    "propose_delete_task",
                )
                if k in tools_map
            ]
            res = run_planner_node(state, active_llm, planner_tools, max_iterations=max_iterations)
            dur = int((time.perf_counter() - t0) * 1000)
            return {**res, "trace": [{"node": "Planner Agent", "duration_ms": dur, "status": "ok"}]}
        except Exception as exc:
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "planner_reasoning": "",
                "agent_errors": [f"Planner Agent failed: {type(exc).__name__}"],
                "trace": [{"node": "Planner Agent", "duration_ms": dur, "status": "error"}],
            }

    def memory_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        try:
            active_llm = llm or get_llm()
            tools_map = _get_tools_map(state)
            mem_tools = [
                tools_map[k]
                for k in ("retrieve_context", "propose_save_memory")
                if k in tools_map
            ]
            res = run_memory_node(state, active_llm, mem_tools, max_iterations=max_iterations)
            dur = int((time.perf_counter() - t0) * 1000)
            return {**res, "trace": [{"node": "Memory Agent", "duration_ms": dur, "status": "ok"}]}
        except Exception as exc:
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "memory_output": "",
                "agent_errors": [f"Memory Agent failed: {type(exc).__name__}"],
                "trace": [{"node": "Memory Agent", "duration_ms": dur, "status": "error"}],
            }

    def analysis_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        try:
            active_llm = llm or get_llm()
            tools_map = _get_tools_map(state)
            ana_tools = [
                tools_map[k]
                for k in ("get_analytics", "get_habits", "get_tasks_history")
                if k in tools_map
            ]
            res = run_analysis_node(state, active_llm, ana_tools, max_iterations=max_iterations)
            dur = int((time.perf_counter() - t0) * 1000)
            return {**res, "trace": [{"node": "Analysis Agent", "duration_ms": dur, "status": "ok"}]}
        except Exception as exc:
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "analysis_output": "",
                "agent_errors": [f"Analysis Agent failed: {type(exc).__name__}"],
                "trace": [{"node": "Analysis Agent", "duration_ms": dur, "status": "error"}],
            }

    def general_chat_node(state: AgentState) -> dict:
        t0 = time.perf_counter()
        active_llm = llm or get_llm()
        intents = state.get("intents", ["general_chat"])
        if "unsupported" in intents:
            dur = int((time.perf_counter() - t0) * 1000)
            return {
                "general_output": (
                    "I'm focused on helping you plan your day, manage tasks and goals, "
                    "search your Second Brain, and review your weekly analytics."
                ),
                "trace": [{"node": "General Responder", "duration_ms": dur, "status": "ok"}],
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
        dur = int((time.perf_counter() - t0) * 1000)
        return {
            "general_output": content,
            "trace": [{"node": "General Responder", "duration_ms": dur, "status": "ok"}],
        }

    def synthesizer_node(state: AgentState) -> dict:
        """Merge outputs from all executed agents into one coherent reply & deduplicate actions."""
        t0 = time.perf_counter()
        sections = [
            state.get("memory_output"),
            state.get("goal_output"),
            state.get("planner_reasoning"),
            state.get("analysis_output"),
            state.get("general_output"),
        ]
        parts = [s.strip() for s in sections if isinstance(s, str) and s.strip()]

        errors = state.get("agent_errors", [])
        if errors:
            parts.append("Note: " + "; ".join(errors))

        unique_ids = list(dict.fromkeys(collected_action_ids))
        if unique_ids:
            parts.append(
                f"I've prepared {len(unique_ids)} proposed action{'s' if len(unique_ids) != 1 else ''} below — "
                "please review and confirm them to apply."
            )

        reply = "\n\n".join(parts) if parts else "I reviewed your request."
        dur = int((time.perf_counter() - t0) * 1000)
        return {
            "reply": reply,
            "proposed_action_ids": unique_ids,
            "trace": [{"node": "Synthesizer", "duration_ms": dur, "status": "ok"}],
        }

    graph = StateGraph(AgentState)
    graph.add_node("conversation_memory", conversation_memory_node)
    graph.add_node("orchestrator", orchestrator_node)
    graph.add_node("memory_prefetch", memory_prefetch_node)
    graph.add_node("goal_agent", goal_node)
    graph.add_node("planner_agent", planner_node)
    graph.add_node("memory_agent", memory_node)
    graph.add_node("analysis_agent", analysis_node)
    graph.add_node("general_chat", general_chat_node)
    graph.add_node("synthesizer", synthesizer_node)

    graph.set_entry_point("conversation_memory")
    graph.add_edge("conversation_memory", "orchestrator")
    graph.add_edge("orchestrator", "memory_prefetch")
    graph.add_conditional_edges("memory_prefetch", fan_out_agents)
    graph.add_conditional_edges(
        "goal_agent",
        route_after_goal,
        {"planner_agent": "planner_agent", "synthesizer": "synthesizer"},
    )
    graph.add_edge("planner_agent", "synthesizer")
    graph.add_edge("memory_agent", "synthesizer")
    graph.add_edge("analysis_agent", "synthesizer")
    graph.add_edge("general_chat", "synthesizer")
    graph.add_edge("synthesizer", END)

    return graph.compile()
