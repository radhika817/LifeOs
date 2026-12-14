import { Check, Plus } from 'lucide-react';
import { Card } from '../ui';
import type { TaskItem } from '../../data/mock';

interface TaskListCardProps {
  title: string;
  tasks: TaskItem[];
  onToggleTask: (id: string) => void;
  variant?: 'today' | 'tomorrow';
}

const darkCategoryClasses: Record<string, string> = {
  Work: 'bg-accent-blue/15 text-accent-blue border-accent-blue/30',
  Health: 'bg-accent-mint/15 text-accent-mint border-accent-mint/30',
  Study: 'bg-accent-purple/15 text-accent-purple border-accent-purple/30',
  Family: 'bg-accent-coral/15 text-accent-coral border-accent-coral/30',
  Other: 'bg-surface-elevated text-ink-muted border-border-subtle',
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
          ? 'border-transparent bg-today-bg text-today-text'
          : 'border-border-subtle bg-surface'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          className={`font-display text-lg font-bold ${
            isToday ? 'text-today-text' : 'text-ink'
          }`}
        >
          {title}
        </h2>

        <div
          className={`flex items-center gap-1.5 text-xs font-semibold ${
            isToday ? 'text-today-text' : 'text-ink-muted'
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
                    : 'bg-today-row hover:bg-white/40'
                  : 'bg-surface-elevated hover:bg-hovertint'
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
                        ? 'border-today-text bg-today-text text-today-bg'
                        : 'border-today-text/60 bg-transparent group-hover:border-today-text'
                      : task.completed
                      ? 'border-accent-teal bg-accent-teal text-white'
                      : 'border-border-strong bg-transparent group-hover:border-ink'
                  }`}
                >
                  {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>

                <span
                  className={`truncate text-xs font-medium transition-colors sm:text-sm ${
                    isToday
                      ? task.completed
                        ? 'text-today-text/65 line-through'
                        : 'text-today-text'
                      : task.completed
                      ? 'text-ink-muted line-through'
                      : 'text-ink'
                  }`}
                >
                  {task.title}
                </span>
              </button>

              <span
                className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  isToday
                    ? 'border-today-text/20 bg-white/35 text-today-text'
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
