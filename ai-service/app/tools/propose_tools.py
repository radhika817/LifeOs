import json
import os
from typing import List, Literal, Optional

import httpx
from langchain_core.tools import tool

from app.schemas import (
    CreateTaskPayload,
    DeleteTaskPayload,
    RescheduleTaskItem,
    RescheduleTasksPayload,
    UpdateTaskPayload,
)

NODE_API_URL = os.getenv("NODE_API_URL", "http://127.0.0.1:5000").rstrip("/")


def _post_pending_action(
    internal_token: str,
    conversation_id: str,
    action_type: str,
    summary: str,
    payload: dict,
) -> dict:
    with httpx.Client(timeout=5.0) as client:
        res = client.post(
            f"{NODE_API_URL}/internal/agent-actions",
            headers={"Authorization": f"Bearer {internal_token}"},
            json={
                "agent_name": "planner",
                "action_type": action_type,
                "summary": summary,
                "conversation_id": conversation_id,
                "payload": payload,
            },
        )
        res.raise_for_status()
        return res.json()


def make_propose_tools(
    internal_token: str,
    conversation_id: str,
    collected_action_ids: List[str],
):
    """Create propose-only tools that queue pending agent_actions rows in Node."""

    @tool
    def propose_create_task(
        title: str,
        due_date: Optional[str] = None,
        scheduled_start: Optional[str] = None,
        scheduled_end: Optional[str] = None,
        category: Literal["work", "health", "study", "family", "other"] = "other",
        priority: Literal["low", "medium", "high", "critical"] = "medium",
        notes: Optional[str] = None,
        goal_id: Optional[str] = None,
    ) -> str:
        """Propose creating a new task for the user to confirm. Never writes directly."""
        validated = CreateTaskPayload(
            title=title,
            due_date=due_date,
            scheduled_start=scheduled_start,
            scheduled_end=scheduled_end,
            category=category,
            priority=priority,
            notes=notes,
            goal_id=goal_id,
        )
        time_info = f" ({due_date})" if due_date else ""
        summary = f"Create task: {validated.title}{time_info}"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "create_task",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_update_task(
        task_id: str,
        title: Optional[str] = None,
        due_date: Optional[str] = None,
        scheduled_start: Optional[str] = None,
        scheduled_end: Optional[str] = None,
        priority: Optional[Literal["low", "medium", "high", "critical"]] = None,
        status: Optional[Literal["todo", "in_progress", "done"]] = None,
    ) -> str:
        """Propose updating an existing task for the user to confirm."""
        validated = UpdateTaskPayload(
            task_id=task_id,
            title=title,
            due_date=due_date,
            scheduled_start=scheduled_start,
            scheduled_end=scheduled_end,
            priority=priority,
            status=status,
        )
        summary = f"Update task {title or task_id}"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "update_task",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_reschedule_tasks(items: List[dict]) -> str:
        """Propose rescheduling one or more tasks. Each item needs task_id and new due_date/scheduled_start/scheduled_end."""
        validated = RescheduleTasksPayload(
            items=[RescheduleTaskItem(**item) for item in items]
        )
        summary = f"Reschedule {len(validated.items)} task(s)"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "reschedule_tasks",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_delete_task(task_id: str, title: Optional[str] = None) -> str:
        """Propose deleting a task for the user to confirm."""
        validated = DeleteTaskPayload(task_id=task_id, title=title)
        summary = f"Delete task: {title or task_id}"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "delete_task",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    return [
        propose_create_task,
        propose_update_task,
        propose_reschedule_tasks,
        propose_delete_task,
    ]

