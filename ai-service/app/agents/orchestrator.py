from datetime import date
from langchain_core.messages import HumanMessage, SystemMessage
from app.schemas import MultiIntentClassification


def run_conversation_memory_node(state: dict) -> dict:
    """
    Conversation Memory Node:
    Keeps the last 10 messages verbatim and produces a short rolling summary
    when the conversation is longer.
    """
    history = list(state.get("history", []))
    if len(history) <= 10:
        return {"recent_history": history, "conversation_summary": ""}

    older = history[:-10]
    recent = history[-10:]
    snippets = [f"{m['role']}: {m['content'][:120]}" for m in older[-6:]]
    summary = "Earlier in this conversation: " + " | ".join(snippets)
    return {"recent_history": recent, "conversation_summary": summary}


def run_orchestrator_node(state: dict, llm) -> dict:
    """
    Orchestrator Node:
    Classifies the user's message into a LIST of intents so multi-part requests
    can fan out to Goal, Planner, Memory, and Analysis agents.
    """
    today_iso = date.today().isoformat()
    system_prompt = (
        f"You are the LifeOS Orchestrator. Today's date is {today_iso}.\n"
        "Classify the user's request into one or more intents from:\n"
        "- 'plan_day': schedule/plan their day or week around deadlines.\n"
        "- 'manage_tasks': create, update, reschedule, or delete tasks.\n"
        "- 'manage_goals': create goals, break a goal into milestones, or suggest next steps for a goal.\n"
        "- 'memory_query': ask about saved notes or stored memories (e.g. 'What did I save about TCP?').\n"
        "- 'save_memory': user states a personal preference or durable fact to remember.\n"
        "- 'weekly_review': user asks for a weekly review, progress analysis, or habit/task patterns.\n"
        "- 'general_chat': greetings or general questions.\n"
        "- 'unsupported': requests outside LifeOS.\n"
        "If a message has multiple parts (e.g. plan week + goal + remember preference), return ALL relevant intents."
    )

    structured_llm = llm.with_structured_output(MultiIntentClassification)
    classification: MultiIntentClassification = structured_llm.invoke(
        [
            SystemMessage(content=system_prompt),
            HumanMessage(content=state["message"]),
        ]
    )

    return {
        "intents": classification.intents,
        "extracted_params": {
            "dates": classification.dates,
            "durations_minutes": classification.durations_minutes,
            "priorities": classification.priorities,
            "goal_hint": classification.goal_hint,
            "memory_hint": classification.memory_hint,
            "reasoning": classification.reasoning,
        },
    }
