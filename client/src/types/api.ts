export type TaskCategoryApi = 'work' | 'health' | 'study' | 'family' | 'other';
export type PriorityApi = 'low' | 'medium' | 'high' | 'critical';
export type TaskStatusApi = 'todo' | 'in_progress' | 'done';

export interface ApiTask {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  category: TaskCategoryApi;
  due_date: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  priority: PriorityApi;
  status: TaskStatusApi;
  goal_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiMilestone {
  id: string;
  user_id: string;
  goal_id: string;
  title: string;
  due_date: string | null;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

export type GoalStatusApi = 'active' | 'completed' | 'at_risk';

export interface ApiGoal {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string | null;
  due_date: string | null;
  status: GoalStatusApi;
  priority: PriorityApi;
  progress: number;
  milestones: ApiMilestone[];
  created_at: string;
  updated_at: string;
}

export interface ApiHabitLog {
  log_date: string;
  weekday?: string;
  completed: boolean;
  logged?: boolean;
}

export interface ApiHabit {
  id: string;
  user_id: string;
  name: string;
  icon: string | null;
  frequency: string;
  target_per_week: number;
  archived: boolean;
  stacked_after_habit_id: string | null;
  reminder_time: string | null;
  logs: ApiHabitLog[];
  logs30: ApiHabitLog[];
  todayDone: boolean;
  currentStreak: number;
  longestStreak: number;
  successRate: number;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsResponse {
  range: 'week' | 'month';
  startDate: string;
  tasks: {
    completedPerDay: { date: string; label: string; completed: number }[];
    completionRate: number;
    byCategory: { category: string; count: number }[];
    overdueCount: number;
    totalTasks: number;
    completedTasks: number;
  };
  goals: {
    completionPercentage: number;
    atRiskCount: number;
    items: { id: string; title: string; progress: number; status: GoalStatusApi }[];
  };
  habits: {
    consistencyScore: number;
    label: 'Weak' | 'Okay' | 'Strong' | 'Excellent';
    summary: string;
    doneToday: number;
    totalHabits: number;
    bestStreak: number;
    successRate: number;
    weeklyTrend: { date: string; weekday: string; rate: number; isBest: boolean }[];
    bestHabit: string | null;
    worstHabit: string | null;
    bestWeekday: string;
  };
  consistencyBreakdown: {
    key: string;
    label: string;
    score: number;
    max: number;
    color: string;
  }[];
  insights: string[];
}

export interface ApiNote {
  id: string;
  user_id: string;
  title: string;
  content: string;
  source_url: string | null;
  tags: string[];
  pinned: boolean;
  has_embedding?: boolean;
  similarity?: number;
  created_at: string;
  updated_at: string;
}

export interface NoteSearchResponse {
  mode: 'semantic' | 'keyword';
  results: ApiNote[];
}

export type MemoryKind = 'fact' | 'preference' | 'context';

export interface ApiMemory {
  id: string;
  user_id: string;
  content: string;
  kind: MemoryKind;
  source_note_id: string | null;
  has_embedding?: boolean;
  created_at: string;
  updated_at: string;
}

export type AgentActionStatus = 'pending' | 'confirmed' | 'rejected' | 'applied';

export interface TraceStep {
  node: string;
  duration_ms: number;
  status: 'ok' | 'error' | 'skipped';
}

export interface ApiAgentAction {
  id: string;
  user_id: string;
  agent_name: string;
  action_type:
    | 'create_task'
    | 'update_task'
    | 'reschedule_tasks'
    | 'delete_task'
    | 'create_goal'
    | 'add_milestones'
    | 'update_goal'
    | 'save_memory'
    | 'complete_task'
    | 'log_habit'
    | 'save_note';
  summary: string | null;
  conversation_id: string | null;
  payload: Record<string, unknown>;
  source?: string;
  status: AgentActionStatus;
  created_at: string;
  resolved_at: string | null;
}

export interface ApiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface AgentChatResponse {
  reply: string;
  actions: ApiAgentAction[];
  trace: TraceStep[];
  structured_review?: { summary: string } | null;
  conversation_id: string;
}

export interface BriefingResponse {
  date: string;
  bullets: { id: string; text: string; tone: string }[];
  actions: ApiAgentAction[];
  trace: TraceStep[];
  source: 'ai' | 'fallback';
}

export type NotificationType =
  | 'briefing'
  | 'reminder'
  | 'carry_over'
  | 'weekly_review'
  | 'system';

export interface ApiNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  read_at: string | null;
  dedupe_key: string;
  created_at: string;
}

export interface UserSettings {
  id: string;
  user_id: string;
  timezone: string;
  working_hours_start: string;
  working_hours_end: string;
  briefing_enabled: boolean;
  briefing_time: string;
  weekly_review_enabled: boolean;
  weekly_review_day:
    | 'Sunday'
    | 'Monday'
    | 'Tuesday'
    | 'Wednesday'
    | 'Thursday'
    | 'Friday'
    | 'Saturday';
  weekly_review_time: string;
  reminders_enabled: boolean;
  reminder_lead_minutes: number;
  carry_over_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  ai_use_notes_context: boolean;
  theme?: 'light' | 'dark' | 'system';
  mcp_enabled?: boolean;
}
