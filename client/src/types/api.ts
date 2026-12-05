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

