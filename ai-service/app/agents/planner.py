import os
from datetime import date, timedelta
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage, ToolMessage

MAX_TOOL_ITERATIONS = 8


def _extract_text(content) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = [p.get("text", "") for p in content if isinstance(p, dict)]
        return "\n".join(p for p in parts if p)
    return str(content or "")


def run_planner_node(state: dict, llm, tools: list, max_iterations: int = MAX_TOOL_ITERATIONS) -> dict:
    """
    Planner Agent Node:
    Tool-calling loop capped at `max_iterations` steps.
    Reads the user's current tasks, goals, and schedule, avoids time conflicts,
    respects the working window (default 09:00-21:00), and proposes changes via
    propose_* tools (never writes directly to the database).
    """
    work_start = os.getenv("WORKING_HOURS_START", "09:00")
    work_end = os.getenv("WORKING_HOURS_END", "21:00")
    today_iso = date.today().isoformat()
    tomorrow_iso = (date.today() + timedelta(days=1)).isoformat()

    system_prompt = (
        f"You are the LifeOS Planner Agent. Today is {today_iso}, tomorrow is {tomorrow_iso}.\n"
        f"Working window: {work_start} to {work_end} local time.\n"
        "Rules:\n"
        "1. First read existing tasks and goals using get_tasks / get_goals / get_today_summary.\n"
        "2. Avoid scheduling conflicts with existing scheduled_start/scheduled_end blocks.\n"
        "3. Respect priorities and deadlines; link goal_id ONLY if a goal clearly matches.\n"
        "4. NEVER claim a task is saved — you can only PROPOSE actions using propose_create_task, "
        "propose_update_task, propose_reschedule_tasks, or propose_delete_task.\n"
        "5. Use ISO 8601 timestamps with timezone or local offset for scheduled_start/scheduled_end "
        f"(e.g. {today_iso}T14:00:00Z).\n"
        "6. Briefly explain your scheduling reasoning."
    )

    messages = [SystemMessage(content=system_prompt)]
    for h in state.get("history", [])[-6:]:
        if h["role"] == "user":
            messages.append(HumanMessage(content=h["content"]))
        else:
            messages.append(AIMessage(content=h["content"]))

    extracted = state.get("extracted_params", {})
    messages.append(
        HumanMessage(
            content=(
                f"{state['message']}\n\n"
                f"[Orchestrator params: dates={extracted.get('dates', [])}, "
                f"durations={extracted.get('durations_minutes', [])}, "
                f"priorities={extracted.get('priorities', [])}]"
            )
        )
    )

    tools_by_name = {t.name: t for t in tools}
    llm_with_tools = llm.bind_tools(tools)

    final_reasoning = ""
    loop_hit_limit = False

    for step in range(max_iterations):
        ai_msg = llm_with_tools.invoke(messages)
        messages.append(ai_msg)

        tool_calls = getattr(ai_msg, "tool_calls", None) or []
        if not tool_calls:
            final_reasoning = _extract_text(ai_msg.content)
            break

        for tc in tool_calls:
            name = tc["name"]
            args = tc.get("args", {})
            call_id = tc.get("id", f"call_{step}_{name}")
            if name not in tools_by_name:
                output = f"Error: unknown tool '{name}'"
            else:
                try:
                    output = tools_by_name[name].invoke(args)
                except Exception as exc:
                    output = f"Tool error: {exc}"
            messages.append(ToolMessage(content=str(output), tool_call_id=call_id))
    else:
        loop_hit_limit = True
        final_reasoning = "Reached the maximum planning step limit and summarized proposed actions."

    trace = list(state.get("trace", []))
    trace.append("Planner Agent")

    return {
        "planner_reasoning": final_reasoning,
        "loop_hit_limit": loop_hit_limit,
        "trace": trace,
    }

