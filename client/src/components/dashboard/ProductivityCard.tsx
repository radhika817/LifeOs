import { ChevronDown } from 'lucide-react';
import { Card } from '../ui';
import type { ProductivityStat } from '../../data/mock';

interface ProductivityCardProps {
  score: number;
  period: string;
  stats: ProductivityStat[];
}

export function ProductivityCard({ score, period, stats }: ProductivityCardProps) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <Card padding="lg" interactive>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-white">
          Productivity
        </h2>

        <button
          type="button"
          aria-label="Select productivity time range"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          {period}
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        </button>
      </div>

      <div className="mt-5 flex items-center gap-6">
        <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="9"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="#4F8DF6"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-display text-2xl font-bold text-white">
              {score}%
            </span>
          </div>
        </div>

        <dl className="min-w-0 flex-1 space-y-2.5">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-[11px] text-slate-400">{stat.label}</dt>
              <dd className="font-display text-sm font-bold text-white">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
