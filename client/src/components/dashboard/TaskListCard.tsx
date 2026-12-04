import { Check, Plus } from 'lucide-react';
import { Card } from '../ui';
import type { TaskCategory, TaskItem } from '../../data/mock';

interface TaskListCardProps {
  title: string;
  tasks: TaskItem[];
  onToggleTask: (id: string) => void;
  variant?: 'today' | 'tomorrow';
}

const darkCategoryClasses: Record<string, string> = {
  Work: 'bg-accent-blue/15 text-accent-blue border-accent-blue/25',
  Health: 'bg-accent-mint/15 text-accent-mint border-accent-mint/25',
  Study: 'bg-accent-purple/15 text-accent-purple border-accent-purple/25',
  Family: 'bg-accent-coral/15 text-accent-coral border-accent-coral/25',
  Other: 'bg-white/10 text-slate-300 border-white/15',
};

export function TaskListCard({
  title,
  tasks,
  onToggleTask,
  variant = 'today',
}: TaskListCardProps) {
  const completedCount = tasks.filter((t) => t.completed).length;
  const isToday = variant === 'today';

  return (
    <Card
      padding="lg"
      className={
        isToday
          ? 'border-transparent bg-[#E89B8B] text-[#1A1412]'
          : 'border-white/[0.08] bg-surface'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          className={`font-display text-lg font-bold ${
            isToday ? 'text-[#1A1412]' : 'text-white'
          }`}
        >
          {title}
        </h2>

        <div
          className={`flex items-center gap-1.5 text-xs font-semibold ${
            isToday ? 'text-[#2B1F1C]' : 'text-slate-300'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>
            {completedCount}/{tasks.length}
          </span>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {tasks.map((task) => (
          <li key={task.id}>
            <div
              className={`flex items-center justify-between gap-3 rounded-full px-3.5 py-2 transition-colors ${
                isToday
                  ? task.completed
                    ? 'bg-transparent'
                    : 'bg-white/20 hover:bg-white/30'
                  : 'bg-white/[0.04] hover:bg-white/[0.07]'
              }`}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={task.completed}
                aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
                onClick={() => onToggleTask(task.id)}
                className="group flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all ${
                    isToday
                      ? task.completed
                        ? 'border-[#1A1412] bg-[#1A1412] text-[#E89B8B]'
                        : 'border-[#1A1412]/55 bg-transparent group-hover:border-[#1A1412]'
                      : task.completed
                      ? 'border-accent-teal bg-accent-teal text-canvas'
                      : 'border-white/30 bg-transparent group-hover:border-white/60'
                  }`}
                >
                  {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>

                <span
                  className={`truncate text-xs font-medium transition-colors sm:text-sm ${
                    isToday
                      ? task.completed
                        ? 'text-[#1A1412]/60 line-through'
                        : 'text-[#1A1412]'
                      : task.completed
                      ? 'text-slate-500 line-through'
                      : 'text-slate-200 group-hover:text-white'
                  }`}
                >
                  {task.title}
                </span>
              </button>

              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  isToday
                    ? 'border-[#1A1412]/15 bg-white/30 text-[#1A1412]'
                    : darkCategoryClasses[task.category] ?? darkCategoryClasses.Other
                }`}
              >
                {task.category}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
