import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flame,
  Lightbulb,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card } from '../components/ui';
import { apiFetch } from '../lib/api';
import type { AnalyticsResponse } from '../types/api';

const PIE_COLORS = ['#3B82F6', '#6EE7B7', '#8B5CF6', '#E8907F', '#94A3B8'];

function getBarColor(rate: number): string {
  if (rate >= 75) return '#2DD4BF'; // teal good
  if (rate >= 45) return '#F59E0B'; // amber medium
  return '#EF4444'; // red poor
}

function AnalyticsSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-6">
      <div className="h-36 rounded-2xl border border-white/[0.08] bg-surface" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="h-24 rounded-2xl border border-white/[0.08] bg-surface" />
        <div className="h-24 rounded-2xl border border-white/[0.08] bg-surface" />
        <div className="h-24 rounded-2xl border border-white/[0.08] bg-surface" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-72 rounded-2xl border border-white/[0.08] bg-surface" />
        <div className="h-72 rounded-2xl border border-white/[0.08] bg-surface" />
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  const [range, setRange] = useState<'week' | 'month'>('week');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['analytics', range],
    queryFn: () => apiFetch<AnalyticsResponse>(`/api/analytics?range=${range}`),
  });

  if (isLoading) {
    return <AnalyticsSkeleton />;
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-2xl py-12">
        <Card padding="lg" className="border-accent-coral/35 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-accent-coral" />
          <h2 className="mt-3 font-display text-lg font-semibold text-white">
            Failed to load analytics
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {error instanceof Error ? error.message : 'Something went wrong.'}
          </p>
          <Button variant="primary" onClick={() => refetch()} className="mt-5">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </Card>
      </div>
    );
  }

  const hasAnyData =
    data.habits.totalHabits > 0 ||
    data.tasks.totalTasks > 0 ||
    data.goals.items.length > 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header + Range Toggle */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Streak tracking, consistency breakdown, and productivity patterns
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-surface p-1">
          <button
            type="button"
            onClick={() => setRange('week')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              range === 'week'
                ? 'bg-accent-blue text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            This week
          </button>
          <button
            type="button"
            onClick={() => setRange('month')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              range === 'month'
                ? 'bg-accent-blue text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            This month
          </button>
        </div>
      </div>

      {!hasAnyData ? (
        <Card padding="lg" className="flex flex-col items-center py-14 text-center">
          <BarChart3 className="h-10 w-10 text-slate-500" />
          <h2 className="mt-3 font-display text-base font-semibold text-white">
            No analytics data yet
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Add some tasks, goals, or habits to start seeing your patterns here.
          </p>
        </Card>
      ) : (
        <>
          {/* Hero Consistency Score */}
          <Card padding="lg" className="border-accent-teal/25 bg-gradient-to-br from-surface via-surface to-accent-teal/[0.06]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-5xl font-bold tracking-tight text-accent-teal sm:text-6xl">
                  {data.habits.consistencyScore}
                  <span className="text-2xl text-slate-400 sm:text-3xl">/100</span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Consistency Score — {data.habits.label}
                  </span>
                  <Badge variant="teal">{data.habits.bestWeekday} best day</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-400">{data.habits.summary}</p>
              </div>
            </div>
          </Card>

          {/* 3 Stat Cards: Done, Streak, Rate */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card padding="md" className="text-center">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-accent-mint/15 text-accent-mint">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-accent-mint">
                {data.habits.doneToday}/{data.habits.totalHabits}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Done
              </p>
            </Card>

            <Card padding="md" className="text-center">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-accent-coral/15 text-accent-coral">
                <Flame className="h-5 w-5" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-accent-coral">
                {data.habits.bestStreak}d
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Streak
              </p>
            </Card>

            <Card padding="md" className="text-center">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-accent-teal/15 text-accent-teal">
                <TrendingUp className="h-5 w-5" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-accent-teal">
                {data.habits.successRate}%
              </p>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Rate
              </p>
            </Card>
          </div>

          {/* Weekly Consistency Trend + Consistency Breakdown */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card padding="lg">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Weekly Consistency Trend
                </h2>
                <span className="text-xs text-slate-400">
                  Best: <strong className="text-white">{data.habits.bestWeekday}</strong>
                </span>
              </div>

              <div
                className="mt-4 h-56 w-full"
                role="img"
                aria-label={`Weekly consistency bar chart. Best weekday is ${data.habits.bestWeekday}.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.habits.weeklyTrend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <XAxis
                      dataKey="weekday"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 10 }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                      contentStyle={{
                        backgroundColor: '#0D1526',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#F1F5F9',
                      }}
                      formatter={(val) => [`${val}%`, 'Consistency']}
                    />
                    <Bar dataKey="rate" radius={[6, 6, 4, 4]} barSize={28}>
                      {data.habits.weeklyTrend.map((entry, idx) => (
                        <Cell
                          key={`bar-${idx}`}
                          fill={getBarColor(entry.rate)}
                          stroke={entry.isBest ? '#FFFFFF' : 'none'}
                          strokeWidth={entry.isBest ? 2 : 0}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Teal &ge;75% · Amber 45–74% · Red &lt;45% · White outline marks best day
              </p>
            </Card>

            <Card padding="lg">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Consistency Breakdown
              </h2>

              <div className="mt-5 space-y-4">
                {data.consistencyBreakdown.map((item) => {
                  const pct = item.max > 0 ? Math.round((item.score / item.max) * 100) : 0;
                  return (
                    <div key={item.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="font-medium text-slate-200">{item.label}</span>
                        </div>
                        <span className="font-mono font-semibold text-slate-300">
                          {item.score}/{item.max}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: item.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Tasks Completed Per Day + Tasks By Category */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card padding="lg" className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tasks Completed Per Day
                </h2>
                <span className="text-xs text-slate-400">
                  {data.tasks.completedTasks}/{data.tasks.totalTasks} done ({data.tasks.completionRate}%)
                </span>
              </div>

              <div
                className="mt-4 h-56 w-full"
                role="img"
                aria-label={`Area chart of tasks completed per day. Overall completion rate is ${data.tasks.completionRate} percent.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.tasks.completedPerDay} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="taskAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#94A3B8', fontSize: 11 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 10 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0D1526',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                        color: '#F1F5F9',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="completed"
                      stroke="#3B82F6"
                      strokeWidth={2}
                      fill="url(#taskAreaGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padding="lg">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Tasks by Category
              </h2>

              {data.tasks.byCategory.length === 0 ? (
                <p className="mt-8 text-center text-xs text-slate-500">No tasks yet.</p>
              ) : (
                <>
                  <div
                    className="mt-2 h-44 w-full"
                    role="img"
                    aria-label="Donut chart of tasks by category"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.tasks.byCategory}
                          dataKey="count"
                          nameKey="category"
                          innerRadius={42}
                          outerRadius={66}
                          paddingAngle={3}
                        >
                          {data.tasks.byCategory.map((_entry, idx) => (
                            <Cell
                              key={`pie-${idx}`}
                              fill={PIE_COLORS[idx % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0D1526',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '0.75rem',
                            fontSize: '12px',
                            color: '#F1F5F9',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-2 flex flex-wrap justify-center gap-3">
                    {data.tasks.byCategory.map((item, idx) => (
                      <div key={item.category} className="flex items-center gap-1.5 text-xs text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        <span>
                          {item.category} ({item.count})
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </Card>
          </div>

          {/* Goal Progress + Insights */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card padding="lg">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Goal Progress
                </h2>
                <span className="text-xs text-slate-400">
                  Avg {data.goals.completionPercentage}% · {data.goals.atRiskCount} at risk
                </span>
              </div>

              <div className="mt-4 space-y-3.5">
                {data.goals.items.length === 0 ? (
                  <p className="text-xs text-slate-500">No goals created yet.</p>
                ) : (
                  data.goals.items.map((g) => (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-slate-200">{g.title}</span>
                        <span className="font-semibold text-white">{g.progress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-accent-teal to-accent-blue"
                          style={{ width: `${g.progress}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card padding="lg">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-accent-coral" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Insights
                </h2>
              </div>

              <ul className="mt-4 space-y-2.5">
                {data.insights.map((insight, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200"
                  >
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-teal" />
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

