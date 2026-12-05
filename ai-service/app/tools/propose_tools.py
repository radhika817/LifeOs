import json
import os
import re
from typing import List, Literal, Optional

import httpx
from langchain_core.tools import tool

from app.schemas import (
    AddMilestonesPayload,
    CreateGoalPayload,
    CreateTaskPayload,
    DeleteTaskPayload,
    MilestoneInput,
    RescheduleTaskItem,
    RescheduleTasksPayload,
    SaveMemoryPayload,
    UpdateGoalPayload,
    UpdateTaskPayload,
)

NODE_API_URL = os.getenv("NODE_API_URL", "http://127.0.0.1:5000").rstrip("/")

SENSITIVE_PATTERNS = [
    r"\bpassword\b",
    r"\bpasscode\b",
    r"\bpin\s*(code|number)?\b",
    r"\bapi[_\s-]?key\b",
    r"\bsecret\b",
    r"\bssn\b",
    r"\bsocial\s+security\b",
    r"\bcredit\s+card\b",
    r"\bcvv\b",
    r"\bbank\s+account\b",
    r"\brouting\s+number\b",
    r"\bdiagnosis\b",
    r"\bprescription\b",
    r"\bmedical\s+record\b",
]


def is_sensitive_memory(text: str) -> bool:
    """Return True if text appears to contain passwords, financial, or sensitive health info."""
    lower = text.lower()
    if any(re.search(pat, lower) for pat in SENSITIVE_PATTERNS):
        return True
    # 13-19 digit card-like sequences
    if re.search(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b", text):
        return True
    return False


def _post_pending_action(
    internal_token: str,
    conversation_id: str,
    agent_name: str,
    action_type: str,
    summary: str,
    payload: dict,
) -> dict:
    with httpx.Client(timeout=5.0) as client:
        res = client.post(
            f"{NODE_API_URL}/internal/agent-actions",
            headers={"Authorization": f"Bearer {internal_token}"},
            json={
                "agent_name": agent_name,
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
            "planner",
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
            "planner",
            "update_task",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_reschedule_tasks(items: List[dict]) -> str:
        """Propose rescheduling one or more tasks."""
        validated = RescheduleTasksPayload(
            items=[RescheduleTaskItem(**item) for item in items]
        )
        summary = f"Reschedule {len(validated.items)} task(s)"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "planner",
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
            "planner",
            "delete_task",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_create_goal(
        title: str,
        description: Optional[str] = None,
        category: Optional[str] = None,
        due_date: Optional[str] = None,
        priority: Literal["low", "medium", "high", "critical"] = "medium",
        milestones: Optional[List[dict]] = None,
    ) -> str:
        """Propose creating a new goal with optional milestones."""
        ms_items = [MilestoneInput(**m) for m in (milestones or [])]
        validated = CreateGoalPayload(
            title=title,
            description=description,
            category=category,
            due_date=due_date,
            priority=priority,
            milestones=ms_items,
        )
        summary = f"Create goal: {validated.title}"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "goal",
            "create_goal",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_add_milestones(goal_id: str, milestones: List[dict]) -> str:
        """Propose adding 1-12 milestones (each with title and optional due_date) to an existing goal."""
        ms_items = [MilestoneInput(**m) for m in milestones]
        validated = AddMilestonesPayload(goal_id=goal_id, milestones=ms_items)
        summary = f"Add {len(validated.milestones)} milestone(s) to goal"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "goal",
            "add_milestones",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_update_goal(
        goal_id: str,
        title: Optional[str] = None,
        description: Optional[str] = None,
        category: Optional[str] = None,
        due_date: Optional[str] = None,
        priority: Optional[Literal["low", "medium", "high", "critical"]] = None,
        status: Optional[Literal["active", "completed", "at_risk"]] = None,
    ) -> str:
        """Propose updating an existing goal."""
        validated = UpdateGoalPayload(
            goal_id=goal_id,
            title=title,
            description=description,
            category=category,
            due_date=due_date,
            priority=priority,
            status=status,
        )
        summary = f"Update goal {title or goal_id}"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "goal",
            "update_goal",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    @tool
    def propose_save_memory(
        content: str,
        kind: Literal["fact", "preference", "context"] = "preference",
    ) -> str:
        """Propose saving a durable non-sensitive fact or preference for the user to confirm."""
        if is_sensitive_memory(content):
            return json.dumps(
                {
                    "rejected": True,
                    "reason": "Refused to store sensitive data (passwords, financial, or medical details).",
                }
            )
        validated = SaveMemoryPayload(content=content, kind=kind)
        summary = f"Remember: {validated.content}"
        res = _post_pending_action(
            internal_token,
            conversation_id,
            "memory",
            "save_memory",
            summary,
            validated.model_dump(exclude_none=True),
        )
        action = res["action"]
        collected_action_ids.append(action["id"])
        return json.dumps({"action_id": action["id"], "summary": summary})

    return {
        "propose_create_task": propose_create_task,
        "propose_update_task": propose_update_task,
        "propose_reschedule_tasks": propose_reschedule_tasks,
        "propose_delete_task": propose_delete_task,
        "propose_create_goal": propose_create_goal,
        "propose_add_milestones": propose_add_milestones,
        "propose_update_goal": propose_update_goal,
        "propose_save_memory": propose_save_memory,
    }
