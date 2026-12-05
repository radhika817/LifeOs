import json
import os
from typing import Optional

import httpx
from langchain_core.tools import tool

NODE_API_URL = os.getenv("NODE_API_URL", "http://127.0.0.1:5000").rstrip("/")


def _call_node_get(path: str, internal_token: str, params: dict | None = None) -> dict:
    with httpx.Client(timeout=5.0) as client:
        res = client.get(
            f"{NODE_API_URL}{path}",
            headers={"Authorization": f"Bearer {internal_token}"},
            params=params or {},
        )
        res.raise_for_status()
        return res.json()


def make_read_tools(internal_token: str):
    """Create read-only tools bound to the user's short-lived internal token."""

    @tool
    def get_tasks(start_date: Optional[str] = None, end_date: Optional[str] = None) -> str:
        """Read the user's tasks, optionally filtered by start_date and end_date (YYYY-MM-DD)."""
        data = _call_node_get("/internal/tasks", internal_token)
        tasks = data.get("tasks", [])
        if start_date:
            tasks = [t for t in tasks if not t.get("due_date") or t["due_date"] >= start_date]
        if end_date:
            tasks = [t for t in tasks if not t.get("due_date") or t["due_date"] <= end_date]

        compact = [
            {
                "id": t["id"],
                "title": t["title"],
                "category": t["category"],
                "due_date": t["due_date"],
                "scheduled_start": t["scheduled_start"],
                "scheduled_end": t["scheduled_end"],
                "priority": t["priority"],
                "status": t["status"],
            }
            for t in tasks[:25]
        ]
        return json.dumps({"tasks": compact})

    @tool
    def get_goals() -> str:
        """Read the user's active goals and progress."""
        data = _call_node_get("/internal/goals", internal_token)
        compact = [
            {
                "id": g["id"],
                "title": g["title"],
                "category": g.get("category"),
                "due_date": g.get("due_date"),
                "status": g["status"],
                "progress": g["progress"],
            }
            for g in data.get("goals", [])[:10]
        ]
        return json.dumps({"goals": compact})

    @tool
    def get_habits() -> str:
        """Read the user's active habits and streaks."""
        data = _call_node_get("/internal/habits", internal_token)
        compact = [
            {
                "id": h["id"],
                "name": h["name"],
                "frequency": h["frequency"],
                "currentStreak": h.get("currentStreak", 0),
                "todayDone": h.get("todayDone", False),
            }
            for h in data.get("habits", [])[:15]
        ]
        return json.dumps({"habits": compact})

    @tool
    def get_today_summary() -> str:
        """Read a compact summary of today's tasks, tomorrow's tasks, and top goals."""
        data = _call_node_get("/internal/dashboard", internal_token)
        compact = {
            "todayTasks": [
                {
                    "id": t["id"],
                    "title": t["title"],
                    "status": t["status"],
                    "scheduled_start": t.get("scheduled_start"),
                    "scheduled_end": t.get("scheduled_end"),
                }
                for t in data.get("todayTasks", [])[:15]
            ],
            "tomorrowTasks": [
                {
                    "id": t["id"],
                    "title": t["title"],
                    "status": t["status"],
                }
                for t in data.get("tomorrowTasks", [])[:15]
            ],
            "goals": [
                {"id": g["id"], "title": g["title"], "progress": g["progress"]}
                for g in data.get("goals", [])[:3]
            ],
        }
        return json.dumps(compact)

    return [get_tasks, get_goals, get_habits, get_today_summary]

