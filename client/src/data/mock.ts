export type TaskCategory = 'Work' | 'Health' | 'Study';

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  category: TaskCategory;
}

export interface BriefingInsight {
  id: string;
  text: string;
  icon: 'alert' | 'clock' | 'book' | 'target';
  tone: 'coral' | 'blue' | 'teal' | 'purple';
}

export interface GoalItem {
  id: string;
  title: string;
  dueDate: string;
  progress: number;
  gradient: 'blue-purple' | 'teal-mint' | 'coral-purple';
}

export interface HabitDay {
  day: string;
  rate: number;
}

export interface ProductivityStat {
  label: string;
  value: string;
}

export const BRIEFING_INSIGHTS: BriefingInsight[] = [
  {
    id: 'b1',
    text: '2 important deadlines today',
    icon: 'alert',
    tone: 'coral',
  },
  {
    id: 'b2',
    text: '3 pending tasks',
    icon: 'clock',
    tone: 'blue',
  },
  {
    id: 'b3',
    text: 'Spend 2 hours learning a new skill',
    icon: 'book',
    tone: 'teal',
  },
  {
    id: 'b4',
    text: "Yesterday's goal not completed",
    icon: 'target',
    tone: 'purple',
  },
];

export const PROMPT_SUGGESTIONS: string[] = [
  'Plan my day',
  'Summarize my week',
  'Create a study plan',
  'Add a task',
];

export const INITIAL_TODAY_TASKS: TaskItem[] = [
  {
    id: 't1',
    title: 'Finalize Q4 product roadmap slides',
    completed: true,
    category: 'Work',
  },
  {
    id: 't2',
    title: 'Morning 5km tempo run',
    completed: true,
    category: 'Health',
  },
  {
    id: 't3',
    title: 'Review TCP/IP congestion control notes',
    completed: false,
    category: 'Study',
  },
  {
    id: 't4',
    title: 'Ship Dashboard UI components for LifeOS',
    completed: false,
    category: 'Work',
  },
  {
    id: 't5',
    title: 'Prepare design critique feedback',
    completed: false,
    category: 'Work',
  },
  {
    id: 't6',
    title: 'Read 25 pages of Designing Data-Intensive Apps',
    completed: false,
    category: 'Study',
  },
  {
    id: 't7',
    title: 'Evening mobility & stretching routine',
    completed: false,
    category: 'Health',
  },
];

export const INITIAL_TOMORROW_TASKS: TaskItem[] = [
  {
    id: 'tm1',
    title: 'Weekly sync with engineering leads',
    completed: false,
    category: 'Work',
  },
  {
    id: 'tm2',
    title: 'Complete subnetting practice set',
    completed: false,
    category: 'Study',
  },
  {
    id: 'tm3',
    title: 'Strength training — upper body',
    completed: false,
    category: 'Health',
  },
  {
    id: 'tm4',
    title: 'Draft API schema for LifeOS tasks',
    completed: false,
    category: 'Work',
  },
];

export const GOALS_DATA: GoalItem[] = [
  {
    id: 'g1',
    title: 'Learn Computer Networks',
    dueDate: 'Due Dec 18',
    progress: 64,
    gradient: 'blue-purple',
  },
  {
    id: 'g2',
    title: 'Build LifeOS Project',
    dueDate: 'Due Dec 30',
    progress: 33,
    gradient: 'coral-purple',
  },
  {
    id: 'g3',
    title: 'Fitness',
    dueDate: 'Due Jan 10',
    progress: 88,
    gradient: 'teal-mint',
  },
];

export const HABIT_DATA = {
  successRate: 80,
  streakDays: 14,
  weekly: [
    { day: 'Mon', rate: 85 },
    { day: 'Tue', rate: 70 },
    { day: 'Wed', rate: 90 },
    { day: 'Thu', rate: 65 },
    { day: 'Fri', rate: 95 },
    { day: 'Sat', rate: 75 },
    { day: 'Sun', rate: 80 },
  ] satisfies HabitDay[],
};

export const PRODUCTIVITY_DATA = {
  score: 87,
  period: 'This Week',
  stats: [
    { label: 'Tasks Completed', value: '24' },
    { label: 'Focus Time', value: '18h 45m' },
    { label: 'Goals Achieved', value: '6' },
  ] satisfies ProductivityStat[],
};

