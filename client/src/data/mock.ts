export type TaskCategory = 'Work' | 'Health' | 'Study';

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  category: TaskCategory;
}

export interface GoalStatTile {
  id: string;
  label: string;
  value: number;
  tone: 'blue' | 'purple' | 'green' | 'orange';
}

export interface GoalItem {
  id: string;
  title: string;
  dueDate: string;
  progress: number;
}

export interface HabitDay {
  day: string;
  rate: number;
  active?: boolean;
}

export interface ProductivityStat {
  label: string;
  value: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  initials: string;
  bgClass: string;
  textClass?: string;
  isAdd?: boolean;
}

export interface CalendarDayTab {
  day: string;
  date: number;
  active?: boolean;
}

export interface CalendarEvent {
  id: string;
  time: string;
  title: string;
  subItems?: string[];
  tag?: string;
  completed?: boolean;
  highlight?: boolean;
}

export interface CalendarGroup {
  period: 'Morning' | 'Noon' | 'Evening';
  events: CalendarEvent[];
}

export const HERO_SUGGESTIONS: {
  id: string;
  text: string;
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}[] = [
  {
    id: 'hs1',
    text: 'Create a content plan for this month',
    position: 'top-left',
  },
  {
    id: 'hs2',
    text: "What's the weather like tomorrow?",
    position: 'top-right',
  },
  {
    id: 'hs3',
    text: 'Summarize this PDF document',
    position: 'bottom-left',
  },
  {
    id: 'hs4',
    text: 'Help me write an email to my team',
    position: 'bottom-right',
  },
];

export const HERO_ACTION_CHIPS: {
  id: string;
  label: string;
  icon: 'search' | 'image' | 'sparkles' | 'more';
}[] = [
  { id: 'c1', label: 'Smart Search', icon: 'search' },
  { id: 'c2', label: 'Generate Image', icon: 'image' },
  { id: 'c3', label: 'Brainstorm', icon: 'sparkles' },
  { id: 'c4', label: 'More', icon: 'more' },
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

export const GOAL_STAT_TILES: GoalStatTile[] = [
  { id: 'gs1', label: 'Total Objectives', value: 3, tone: 'blue' },
  { id: 'gs2', label: 'Key Results', value: 6, tone: 'purple' },
  { id: 'gs3', label: 'Completed', value: 2, tone: 'green' },
  { id: 'gs4', label: 'At Risk', value: 0, tone: 'orange' },
];

export const GOALS_DATA: GoalItem[] = [
  {
    id: 'g1',
    title: 'Learn Computer Networks',
    dueDate: 'Due Dec 18',
    progress: 64,
  },
  {
    id: 'g2',
    title: 'Build LifeOS Project',
    dueDate: 'Due Dec 30',
    progress: 33,
  },
  {
    id: 'g3',
    title: 'Fitness',
    dueDate: 'Due Jan 10',
    progress: 88,
  },
];

export const HABIT_DATA = {
  successRate: 80,
  streakDays: 14,
  weekly: [
    { day: '20 T', rate: 100 },
    { day: '20 T ', rate: 100 },
    { day: '20 T  ', rate: 100 },
    { day: '21 F', rate: 82 },
    { day: '22 S', rate: 100 },
    { day: '23 S', rate: 64 },
    { day: '24 M', rate: 35, active: true },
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

export const INTEGRATIONS_DATA: IntegrationItem[] = [
  {
    id: 'int-slack',
    name: 'Slack',
    initials: 'SL',
    bgClass: 'bg-[#1E2235] border-white/10',
    textClass: 'text-[#E01E5A]',
  },
  {
    id: 'int-whatsapp',
    name: 'WhatsApp',
    initials: 'WA',
    bgClass: 'bg-[#25D366] border-transparent',
    textClass: 'text-white',
  },
  {
    id: 'int-gmail',
    name: 'Gmail',
    initials: 'M',
    bgClass: 'bg-white border-transparent',
    textClass: 'text-[#EA4335]',
  },
  {
    id: 'int-notion',
    name: 'Notion',
    initials: 'N',
    bgClass: 'bg-white border-transparent',
    textClass: 'text-slate-900',
  },
  {
    id: 'int-twitter',
    name: 'Twitter',
    initials: 'X',
    bgClass: 'bg-[#38BDF8] border-transparent',
    textClass: 'text-white',
  },
  {
    id: 'int-instagram',
    name: 'Instagram',
    initials: 'IG',
    bgClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] border-transparent',
    textClass: 'text-white',
  },
  {
    id: 'int-linkedin',
    name: 'LinkedIn',
    initials: 'in',
    bgClass: 'bg-[#0A66C2] border-transparent',
    textClass: 'text-white',
  },
  {
    id: 'int-add',
    name: 'Add New',
    initials: '+',
    bgClass: 'bg-white/[0.06] border-white/10 hover:bg-white/[0.1]',
    textClass: 'text-slate-200',
    isAdd: true,
  },
];

export const CALENDAR_DAYS: CalendarDayTab[] = [
  { day: 'Sun', date: 23 },
  { day: 'Mon', date: 24, active: true },
  { day: 'Tue', date: 25 },
  { day: 'Wed', date: 26 },
  { day: 'Thu', date: 27 },
  { day: 'Fri', date: 28 },
  { day: 'Sat', date: 29 },
];

export const CALENDAR_TIMELINE: CalendarGroup[] = [
  {
    period: 'Morning',
    events: [
      {
        id: 'ev1',
        time: '9:00 am',
        title: 'Stand up',
        subItems: ['Review IA', 'Introduce to client', 'Make an amendment'],
        tag: 'Work',
        completed: true,
        highlight: true,
      },
      {
        id: 'ev2',
        time: '9:30 am',
        title: 'Meeting with developers',
      },
    ],
  },
  {
    period: 'Noon',
    events: [
      {
        id: 'ev3',
        time: '12:00 pm',
        title: 'English lesson & practice',
      },
    ],
  },
  {
    period: 'Evening',
    events: [
      {
        id: 'ev4',
        time: '8:00 pm',
        title: 'Finish design wireframes to present for a client',
      },
      {
        id: 'ev5',
        time: '9:00 pm',
        title: 'Training',
        subItems: ['Take a snacks', 'Introduce to client', 'Make an amendment'],
        tag: 'Work',
        completed: true,
      },
    ],
  },
];
