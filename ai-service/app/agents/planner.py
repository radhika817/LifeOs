import os
from datetime import date, timedelta
from app.agents.tool_loop import MAX_TOOL_ITERATIONS, run_bounded_tool_loop


def run_planner_node(
    state: dict,
    llm,
    tools: list,
    max_iterations: int = MAX_TOOL_ITERATIONS,
) -> dict:
    """
    Planner Agent Node:
    Reads current tasks, goals, and user preferences (from memory_prefetch),
    avoids time conflicts, respects working window (default 09:00-21:00),
    and proposes scheduled tasks via propose_* tools.
    """
    work_start = os.getenv("WORKING_HOURS_START", "09:00")
    work_end = os.getenv("WORKING_HOURS_END", "21:00")
    today_iso = date.today().isoformat()
    tomorrow_iso = (date.today() + timedelta(days=1)).isoformat()

    prefs = state.get("memory_preferences") or "None stored."
    goal_ctx = state.get("goal_output") or ""

    system_prompt = (
        f"You are the LifeOS Planner Agent. Today is {today_iso}, tomorrow is {tomorrow_iso}.\n"
        f"Default working window: {work_start} to {work_end} local time.\n"
        f"Stored user preferences (from Memory): {prefs}\n"
        "Rules:\n"
        "1. First read existing tasks and goals using get_tasks / get_goals / get_today_summary.\n"
        "2. Avoid scheduling conflicts with existing scheduled_start/scheduled_end blocks.\n"
        "3. Respect user preferences (e.g. night vs morning study) and deadlines; link goal_id ONLY if a goal clearly matches.\n"
        "4. NEVER claim a task is saved — you can only PROPOSE actions using propose_create_task, "
        "propose_update_task, propose_reschedule_tasks, or propose_delete_task.\n"
        f"5. Use ISO 8601 timestamps for scheduled_start/scheduled_end (e.g. {today_iso}T14:00:00Z).\n"
        "6. Briefly explain your scheduling reasoning."
    )

    extracted = state.get("extracted_params", {})
    prompt = (
        f"{state['message']}\n\n"
        f"[Orchestrator params: dates={extracted.get('dates', [])}, "
        f"durations={extracted.get('durations_minutes', [])}, "
        f"priorities={extracted.get('priorities', [])}]"
    )
    if goal_ctx:
        prompt += f"\n\n[Goal Agent context: {goal_ctx[:600]}]"

    text, hit_limit = run_bounded_tool_loop(
        llm=llm,
        tools=tools,
        system_prompt=system_prompt,
        user_prompt=prompt,
        history=state.get("recent_history", []),
        max_iterations=max_iterations,
    )

    return {
        "planner_reasoning": text,
        "loop_hit_limit": hit_limit,
    }
