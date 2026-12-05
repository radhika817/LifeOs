from typing import Any, List, Literal, Optional
from pydantic import BaseModel, Field

IntentType = Literal[
    "plan_day",
    "manage_tasks",
    "manage_goals",
    "memory_query",
    "save_memory",
    "weekly_review",
    "general_chat",
    "unsupported",
]


class ChatHistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class TraceStep(BaseModel):
    node: str
    duration_ms: int = 0
    status: Literal["ok", "error", "skipped"] = "ok"


class AgentRunRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    history: List[ChatHistoryMessage] = Field(default_factory=list)
    user_id: str
    internal_token: str
    conversation_id: str


class AgentRunResponse(BaseModel):
    reply: str
    proposed_action_ids: List[str] = Field(default_factory=list)
    trace: List[TraceStep] = Field(default_factory=list)
    structured_review: Optional[dict[str, Any]] = None


class BriefingRequest(BaseModel):
    user_id: str
    internal_token: str
    conversation_id: str


class BriefingResponse(BaseModel):
    bullets: List[dict[str, Any]] = Field(default_factory=list)
    proposed_action_ids: List[str] = Field(default_factory=list)
    trace: List[TraceStep] = Field(default_factory=list)


class MultiIntentClassification(BaseModel):
    intents: List[IntentType] = Field(..., min_length=1)
    dates: List[str] = Field(default_factory=list)
    durations_minutes: List[int] = Field(default_factory=list)
    priorities: List[str] = Field(default_factory=list)
    goal_hint: Optional[str] = None
    memory_hint: Optional[str] = None
    reasoning: str = ""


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


class MilestoneInput(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    due_date: Optional[str] = None


class CreateGoalPayload(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    category: Optional[str] = None
    due_date: Optional[str] = None
    priority: Literal["low", "medium", "high", "critical"] = "medium"
    milestones: List[MilestoneInput] = Field(default_factory=list)


class AddMilestonesPayload(BaseModel):
    goal_id: str
    milestones: List[MilestoneInput] = Field(..., min_length=1, max_length=12)


class UpdateGoalPayload(BaseModel):
    goal_id: str
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    due_date: Optional[str] = None
    priority: Optional[Literal["low", "medium", "high", "critical"]] = None
    status: Optional[Literal["active", "completed", "at_risk"]] = None


class SaveMemoryPayload(BaseModel):
    content: str = Field(..., min_length=1, max_length=2000)
    kind: Literal["fact", "preference", "context"] = "fact"
    source_note_id: Optional[str] = None
