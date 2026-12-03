import {
  BarChart3,
  Bot,
  Brain,
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  Settings,
  Target,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: LayoutDashboard },
  { label: 'Planner', path: '/planner', icon: CalendarDays },
  { label: 'Goals', path: '/goals', icon: Target },
  { label: 'Habits', path: '/habits', icon: CheckCircle2 },
  { label: 'Second Brain', path: '/second-brain', icon: Brain },
  { label: 'AI Assistant', path: '/ai-assistant', icon: Bot },
  { label: 'Analytics', path: '/analytics', icon: BarChart3 },
  { label: 'Settings', path: '/settings', icon: Settings },
];

