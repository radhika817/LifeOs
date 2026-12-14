import { AlertCircle, CheckCircle2, Target, TrendingUp } from 'lucide-react';
import { Card } from '../ui';
import type { GoalItem, GoalStatTile } from '../../data/mock';

interface GoalsCardProps {
  stats: GoalStatTile[];
  goals: GoalItem[];
}

const statIconMap = {
  blue: { icon: Target, bg: 'bg-accent-blue text-white' },
  purple: {
    icon: TrendingUp,
    bg: 'bg-gradient-to-br from-purple-500 to-pink-500 text-white',
  },
  green: { icon: CheckCircle2, bg: 'bg-emerald-600 text-white' },
  orange: { icon: AlertCircle, bg: 'bg-orange-600 text-white' },
};

export function GoalsCard({ stats, goals }: GoalsCardProps) {
  return (
    <Card padding="lg" interactive>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold text-ink">
          Goal Progress
        </h2>
        <span className="text-xs text-ink-muted">OKRs</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-2">
        {stats.map((tile) => {
          const { icon: Icon, bg } = statIconMap[tile.tone];
          return (
            <div
              key={tile.id}
              className="rounded-xl border border-border-subtle bg-surface-elevated p-3"
            >
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${bg}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <p className="mt-2 font-display text-lg font-bold leading-none text-ink">
                {tile.value}
              </p>
              <p className="mt-1 truncate text-[11px] text-ink-muted">
                {tile.label}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-5 space-y-3.5">
        {goals.map((goal) => (
          <div
            key={goal.id}
            className="rounded-xl border border-border-subtle bg-surface-elevated p-3"
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-xs font-semibold text-ink sm:text-sm">
                {goal.title}
              </p>
              <span className="shrink-0 text-xs font-bold text-ink">
                {goal.progress}%
              </span>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-canvas">
              <div
                className="h-full rounded-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 transition-all duration-300"
                style={{ width: `${goal.progress}%` }}
              />
            </div>

            <p className="mt-1.5 text-[11px] text-ink-muted">{goal.dueDate}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
