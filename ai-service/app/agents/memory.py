from app.agents.tool_loop import MAX_TOOL_ITERATIONS, run_bounded_tool_loop
from app.tools.propose_tools import is_sensitive_memory


def run_memory_node(
    state: dict,
    llm,
    tools: list,
    max_iterations: int = MAX_TOOL_ITERATIONS,
) -> dict:
    """
    Memory Agent Node:
    - Calls retrieve_context(query) to answer questions about saved notes/memories,
      citing note titles and never inventing facts if nothing relevant is found.
    - Calls propose_save_memory(content, kind) when the user states a durable
      non-sensitive fact or preference. Never saves passwords, financial, or health secrets.
    """
    if is_sensitive_memory(state["message"]) and "save_memory" in state.get("intents", []):
        return {
            "memory_output": (
                "I cannot save sensitive personal data such as passwords, financial details, "
                "or medical records to long-term memory."
            ),
            "memory_error": None,
        }

    system_prompt = (
        "You are the LifeOS Memory Agent.\n"
        "1. When the user asks about saved notes or past facts, ALWAYS call retrieve_context(query) first.\n"
        "2. Answer ONLY from the retrieved context and cite the exact note titles. "
        "If nothing relevant is found, state clearly that you found no matching notes.\n"
        "3. When the user states a durable preference or fact (e.g. 'I study best at night'), "
        "call propose_save_memory(content, kind) so the user can confirm saving it.\n"
        "4. NEVER propose saving passwords, API keys, financial numbers, or medical details."
    )

    text, _hit = run_bounded_tool_loop(
        llm=llm,
        tools=tools,
        system_prompt=system_prompt,
        user_prompt=state["message"],
        history=state.get("recent_history", []),
        max_iterations=max_iterations,
    )
    return {"memory_output": text, "memory_error": None}

