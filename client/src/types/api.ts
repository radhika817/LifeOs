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

