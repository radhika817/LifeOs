import { Target } from 'lucide-react';
import { Card, ProgressBar } from '../ui';
import type { GoalItem } from '../../data/mock';

interface GoalsCardProps {
  goals: GoalItem[];
}

export function GoalsCard({ goals }: GoalsCardProps) {
  return (
    <Card padding="lg" interactive>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-accent-purple" />
          <h2 className="font-display text-base font-semibold text-white">
            Goals
          </h2>
        </div>
        <span className="text-xs text-slate-400">{goals.length} active</span>
      </div>

      <div className="mt-4 space-y-4">
        {goals.map((goal) => (
          <div key={goal.id} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-sm font-medium text-slate-100">
                {goal.title}
              </p>
              <span className="shrink-0 text-xs font-semibold text-white">
                {goal.progress}%
              </span>
            </div>
            <ProgressBar
              value={goal.progress}
              gradient={goal.gradient}
              size="sm"
            />
            <p className="text-[11px] text-slate-400">{goal.dueDate}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

