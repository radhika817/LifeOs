import { Check } from 'lucide-react';
import { Badge, Card } from '../ui';
import type { BadgeVariant } from '../ui';
import type { TaskCategory, TaskItem } from '../../data/mock';

interface TaskListCardProps {
  title: string;
  tasks: TaskItem[];
  onToggleTask: (id: string) => void;
  variant?: 'today' | 'tomorrow';
}

const categoryBadgeVariant: Record<TaskCategory, BadgeVariant> = {
  Work: 'blue',
  Health: 'mint',
  Study: 'purple',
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
          ? 'border-accent-coral/35 bg-gradient-to-br from-accent-coral/[0.12] via-surface to-surface shadow-[0_0_28px_-10px_rgba(232,144,127,0.3)]'
          : 'border-white/[0.08] bg-surface/80'
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isToday && (
            <span className="h-2.5 w-2.5 rounded-full bg-accent-coral shadow-[0_0_10px_rgba(232,144,127,0.8)]" />
          )}
          <h2 className="font-display text-lg font-semibold text-white">
            {title}
          </h2>
        </div>

        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isToday
              ? 'bg-accent-coral/20 text-accent-coral border border-accent-coral/30'
              : 'bg-white/[0.06] text-slate-300 border border-white/[0.08]'
          }`}
        >
          {completedCount}/{tasks.length}
        </span>
      </div>

      <ul className="mt-4 divide-y divide-white/[0.06]">
        {tasks.map((task) => (
          <li key={task.id} className="py-2.5 first:pt-0 last:pb-0">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={task.completed}
                aria-label={`Mark "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
                onClick={() => onToggleTask(task.id)}
                className="group flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all ${
                    task.completed
                      ? isToday
                        ? 'border-accent-coral bg-accent-coral text-canvas'
                        : 'border-accent-teal bg-accent-teal text-canvas'
                      : 'border-white/25 bg-white/[0.02] group-hover:border-white/50'
                  }`}
                >
                  {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                </span>

                <span
                  className={`truncate text-sm transition-colors ${
                    task.completed
                      ? 'text-slate-500 line-through'
                      : 'text-slate-200 group-hover:text-white'
                  }`}
                >
                  {task.title}
                </span>
              </button>

              <Badge variant={categoryBadgeVariant[task.category]} className="shrink-0">
                {task.category}
              </Badge>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

