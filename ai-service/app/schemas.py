from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field


class ChatHistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class AgentRunRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    history: List[ChatHistoryMessage] = Field(default_factory=list)
    user_id: str
    internal_token: str
    conversation_id: str


class AgentRunResponse(BaseModel):
    reply: str
    proposed_action_ids: List[str] = Field(default_factory=list)
    trace: List[str] = Field(default_factory=list)


class IntentClassification(BaseModel):
    intent: Literal["plan_day", "manage_tasks", "general_chat", "unsupported"]
    dates: List[str] = Field(
        default_factory=list,
        description="Extracted ISO dates YYYY-MM-DD mentioned or implied (e.g. today/tomorrow).",
    )
    durations_minutes: List[int] = Field(
        default_factory=list,
        description="Extracted task durations in minutes.",
    )
    priorities: List[str] = Field(
        default_factory=list,
        description="Extracted priorities (low, medium, high, critical).",
    )
    reasoning: str = Field(
        default="",
        description="One-sentence summary of why this intent was chosen.",
    )


class CreateTaskPayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=250)
    notes: Optional[str] = None
    category: Literal["work", "health", "study", "family", "other"] = "other"
    due_date: Optional[str] = None
    scheduled_start: Optional[str] = None
    scheduled_end: Optional[str] = None
    priority: Literal["low", "medium", "high", "critical"] = "medium"
    goal_id: Optional[str] = None


class UpdateTaskPayload(BaseModel):
    task_id: str
    title: Optional[str] = None
    notes: Optional[str] = None
    category: Optional[Literal["work", "health", "study", "family", "other"]] = None
    due_date: Optional[str] = None
    scheduled_start: Optional[str] = None
    scheduled_end: Optional[str] = None
    priority: Optional[Literal["low", "medium", "high", "critical"]] = None
    status: Optional[Literal["todo", "in_progress", "done"]] = None


class RescheduleTaskItem(BaseModel):
    task_id: str
    due_date: Optional[str] = None
    scheduled_start: Optional[str] = None
    scheduled_end: Optional[str] = None


class RescheduleTasksPayload(BaseModel):
    items: List[RescheduleTaskItem] = Field(..., min_length=1, max_length=20)


class DeleteTaskPayload(BaseModel):
    task_id: str
    title: Optional[str] = None


class ProposeActionResult(BaseModel):
    action_id: str
    summary: str
    payload: dict[str, Any] = Field(default_factory=dict)

