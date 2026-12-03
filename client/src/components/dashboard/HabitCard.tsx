import { Flame } from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from 'recharts';
import { Badge, Card } from '../ui';
import type { HabitDay } from '../../data/mock';

interface HabitCardProps {
  successRate: number;
  streakDays: number;
  weekly: HabitDay[];
}

export function HabitCard({ successRate, streakDays, weekly }: HabitCardProps) {
  return (
    <Card padding="lg" interactive>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Habit Consistency
          </p>
          <p className="mt-1 font-display text-3xl font-bold text-accent-mint">
            {successRate}%
          </p>
        </div>

        <Badge variant="coral" className="py-1">
          <Flame className="h-3.5 w-3.5 text-accent-coral" />
          {streakDays} day streak
        </Badge>
      </div>

      <div className="mt-4 h-28 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weekly} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="habitBarGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6EE7B7" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#2DD4BF" stopOpacity={0.45} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#94A3B8', fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              contentStyle={{
                backgroundColor: '#0D1526',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '0.75rem',
                fontSize: '12px',
                color: '#F1F5F9',
              }}
              formatter={(value) => [`${value}%`, 'Completion']}
            />
            <Bar
              dataKey="rate"
              fill="url(#habitBarGradient)"
              radius={[6, 6, 4, 4]}
              barSize={18}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

