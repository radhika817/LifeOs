from datetime import date
from app.agents.tool_loop import MAX_TOOL_ITERATIONS, run_bounded_tool_loop


def run_goal_node(
    state: dict,
    llm,
    tools: list,
    max_iterations: int = MAX_TOOL_ITERATIONS,
) -> dict:
    """
    Goal Agent Node:
    - Reads goals & detailed milestones/linked tasks via get_goals / get_goal_detail.
    - Breaks long-term goals into 4-8 realistic milestones with target dates via propose_add_milestones.
    - Suggests next 3 achievable steps for an existing goal as tasks linked to goal_id via propose_create_task.
    """
    today_iso = date.today().isoformat()
    system_prompt = (
        f"You are the LifeOS Goal Agent. Today is {today_iso}.\n"
        "1. Always inspect existing goals first with get_goals() and get_goal_detail(goal_id).\n"
        "2. If asked to break down a goal, propose 4-8 realistic milestones with target dates (YYYY-MM-DD) "
        "using propose_add_milestones(goal_id, milestones).\n"
        "3. If asked to suggest next steps, propose up to 3 concrete tasks linked to that goal_id via propose_create_task.\n"
        "4. Never claim changes are saved yet; they are proposals awaiting user confirmation."
    )

    text, _hit = run_bounded_tool_loop(
        llm=llm,
        tools=tools,
        system_prompt=system_prompt,
        user_prompt=state["message"],
        history=state.get("recent_history", []),
        max_iterations=max_iterations,
    )
    return {"goal_output": text, "goal_error": None}

