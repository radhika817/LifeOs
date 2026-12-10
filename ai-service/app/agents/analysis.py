import json
from app.agents.tool_loop import MAX_TOOL_ITERATIONS, run_bounded_tool_loop


def run_analysis_node(
    state: dict,
    llm,
    tools: list,
    max_iterations: int = MAX_TOOL_ITERATIONS,
) -> dict:
    """
    Analysis Agent Node (Read-Only):
    Reads analytics, habits, and task history to produce a grounded weekly review:
    what went well, what slipped, patterns, and 2-3 concrete suggestions.
    Never invents statistics and proposes no DB writes by itself.
    """
    system_prompt = (
        "You are the LifeOS Analysis Agent (read-only).\n"
        "1. Call get_analytics(range='week'), get_habits(), and get_tasks_history(days=14) first.\n"
        "2. Produce a concise weekly review grounded strictly in the returned numbers — NEVER invent stats.\n"
        "3. Organize your response with:\n"
        "   - Went well: ...\n"
        "   - Slipped: ...\n"
        "   - Patterns & Suggestions: 2-3 concrete actionable suggestions.\n"
        "4. Do not propose database changes unless explicitly asked."
    )

    text, _hit = run_bounded_tool_loop(
        llm=llm,
        tools=tools,
        system_prompt=system_prompt,
        user_prompt=state["message"],
        history=state.get("recent_history", []),
        max_iterations=max_iterations,
    )

    # Parse lightweight structured sections for UI card rendering
    structured_review = {"summary": text, "raw": True}
    return {
        "analysis_output": text,
        "structured_review": structured_review,
        "analysis_error": None,
    }

