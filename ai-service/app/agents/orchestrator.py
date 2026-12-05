from datetime import date
from langchain_core.messages import HumanMessage, SystemMessage
from app.schemas import IntentClassification


def run_orchestrator_node(state: dict, llm) -> dict:
    """
    Orchestrator Node:
    Classifies the user's message into an explicit intent
    (plan_day, manage_tasks, general_chat, unsupported) using structured output,
    and extracts dates, durations, and priorities for downstream agents.
    """
    today_iso = date.today().isoformat()
    system_prompt = (
        f"You are the LifeOS Orchestrator. Today's date is {today_iso}.\n"
        "Classify the user's request into one intent:\n"
        "- 'plan_day': user wants to plan/schedule their day or upcoming tasks/study sessions.\n"
        "- 'manage_tasks': user wants to create, update, reschedule, or delete specific tasks.\n"
        "- 'general_chat': greetings, questions, or general productivity advice.\n"
        "- 'unsupported': requests outside LifeOS capabilities.\n"
        "Extract any implied ISO dates (YYYY-MM-DD), durations in minutes, and priorities."
    )

    structured_llm = llm.with_structured_output(IntentClassification)
    classification: IntentClassification = structured_llm.invoke(
        [
            SystemMessage(content=system_prompt),
            HumanMessage(content=state["message"]),
        ]
    )

    trace = list(state.get("trace", []))
    trace.append("Orchestrator")

    return {
        "intent": classification.intent,
        "extracted_params": {
            "dates": classification.dates,
            "durations_minutes": classification.durations_minutes,
            "priorities": classification.priorities,
            "reasoning": classification.reasoning,
        },
        "trace": trace,
    }

