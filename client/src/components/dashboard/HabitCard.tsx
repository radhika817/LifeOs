import { Flame } from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  XAxis,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { Badge, Card } from '../ui';
import type { HabitDay } from '../../data/mock';

interface HabitCardProps {
  successRate: number;
  streakDays: number;
  weekly: HabitDay[];
}

export function HabitCard({ successRate, streakDays, weekly }: HabitCardProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const tickColor = isLight ? '#5B6475' : '#94A3B8';
  const labelColor = isLight ? '#0B1220' : '#CBD5E1';
  const activeFill = isLight ? '#2563EB' : '#FFFFFF';
  const hatchFill = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.22)';

  return (
    <Card padding="lg" interactive>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-4xl font-bold tracking-tight text-accent-mint">
            {successRate}%
          </p>
          <p className="mt-1 text-xs font-medium text-ink-muted">
            Habit success rate
          </p>
        </div>

        <Badge variant="coral" className="py-1">
          <Flame className="h-3.5 w-3.5 text-accent-coral" />
          {streakDays} day streak
        </Badge>
      </div>

      <div className="mt-5 h-32 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weekly} margin={{ top: 18, right: 2, left: 2, bottom: 0 }}>
            <defs>
              <pattern
                id="habitHatch"
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill={hatchFill} />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke={hatchFill}
                  strokeWidth="2"
                />
              </pattern>
            </defs>
            <XAxis
              dataKey="day"
              axisLine={false}
              tickLine={false}
              tick={{ fill: tickColor, fontSize: 10 }}
              interval={0}
            />
            <Bar dataKey="rate" radius={[8, 8, 4, 4]} barSize={22}>
              <LabelList
                dataKey="rate"
                position="top"
                formatter={(val) => `${val}%`}
                style={{ fill: labelColor, fontSize: 10, fontWeight: 500 }}
              />
              {weekly.map((entry, idx) => (
                <Cell
                  key={`cell-${idx}`}
                  fill={entry.active ? activeFill : 'url(#habitHatch)'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
