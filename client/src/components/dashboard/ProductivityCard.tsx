import { ChevronDown } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { Card } from '../ui';
import type { ProductivityStat } from '../../data/mock';

interface ProductivityCardProps {
  score: number;
  period: string;
  stats: ProductivityStat[];
}

export function ProductivityCard({ score, period, stats }: ProductivityCardProps) {
  const { resolvedTheme } = useTheme();
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const trackStroke =
    resolvedTheme === 'light' ? 'rgba(15, 23, 42, 0.1)' : 'rgba(255, 255, 255, 0.08)';
  const ringStroke = resolvedTheme === 'light' ? '#2563EB' : '#4F8DF6';

  return (
    <Card padding="lg" interactive>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-ink">
          Productivity
        </h2>

        <button
          type="button"
          title="Select productivity time range"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors hover:border-border-strong hover:text-ink"
        >
          {period}
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-5 flex items-center gap-6">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={trackStroke}
              strokeWidth="9"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={ringStroke}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-display text-2xl font-bold text-ink">
              {score}%
            </span>
          </div>
        </div>

        <dl className="min-w-0 flex-1 space-y-2.5">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-[11px] text-ink-muted">{stat.label}</dt>
              <dd className="font-display text-sm font-bold text-ink">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
