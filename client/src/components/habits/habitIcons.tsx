import {
  BookOpen,
  Brain,
  Code2,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  Mail,
  Moon,
  Music,
  PenLine,
  Sun,
  type LucideIcon,
} from 'lucide-react';

export const HABIT_ICON_OPTIONS: { key: string; label: string; icon: LucideIcon }[] = [
  { key: 'brain', label: 'Brain', icon: Brain },
  { key: 'flame', label: 'Flame', icon: Flame },
  { key: 'book', label: 'Book', icon: BookOpen },
  { key: 'dumbbell', label: 'Workout', icon: Dumbbell },
  { key: 'droplets', label: 'Water', icon: Droplets },
  { key: 'pen', label: 'Journal', icon: PenLine },
  { key: 'mail', label: 'Inbox', icon: Mail },
  { key: 'sun', label: 'Morning', icon: Sun },
  { key: 'moon', label: 'Sleep', icon: Moon },
  { key: 'heart', label: 'Health', icon: Heart },
  { key: 'code', label: 'Code', icon: Code2 },
  { key: 'music', label: 'Music', icon: Music },
];

export function getHabitIcon(key: string | null): LucideIcon {
  return HABIT_ICON_OPTIONS.find((item) => item.key === key)?.icon ?? Flame;
}

