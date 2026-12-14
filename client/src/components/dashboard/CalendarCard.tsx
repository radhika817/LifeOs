import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { Card } from '../ui';

export interface ScheduledTaskItem {
  id: string;
  title: string;
  category: string;
  due_date: string | null;
  scheduled_start: string;
  scheduled_end: string | null;
  status: 'todo' | 'in_progress' | 'done';
}

interface CalendarCardProps {
  scheduledTasks: ScheduledTaskItem[];
}

function getWeekDays() {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() + (i - 1)); // yesterday through +5 days
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    return {
      iso,
      day: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dateNum: d.getDate(),
      isToday: iso === todayIso,
    };
  });
}

function getPeriod(iso: string): 'Morning' | 'Noon' | 'Evening' {
  const hour = new Date(iso).getHours();
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Noon';
  return 'Evening';
}

export function CalendarCard({ scheduledTasks }: CalendarCardProps) {
  const weekDays = getWeekDays();
  const defaultDay = weekDays.find((d) => d.isToday)?.iso ?? weekDays[0].iso;
  const [activeIso, setActiveIso] = useState<string>(defaultDay);

  const dayTasks = scheduledTasks.filter((t) => {
    const taskDate = t.due_date || t.scheduled_start.slice(0, 10);
    return taskDate === activeIso;
  });

  const groups: Array<{ period: 'Morning' | 'Noon' | 'Evening'; events: ScheduledTaskItem[] }> = [
    { period: 'Morning', events: dayTasks.filter((t) => getPeriod(t.scheduled_start) === 'Morning') },
    { period: 'Noon', events: dayTasks.filter((t) => getPeriod(t.scheduled_start) === 'Noon') },
    { period: 'Evening', events: dayTasks.filter((t) => getPeriod(t.scheduled_start) === 'Evening') },
  ];

  return (
    <Card padding="lg" interactive>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-ink">Calendar</h2>
        <Link
          to="/planner"
          aria-label="Open Planner to add scheduled task"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-canvas transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-accent-blue/40"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-7 border-b border-border-subtle text-center">
        {weekDays.map((d) => {
          const isActive = d.iso === activeIso;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => setActiveIso(d.iso)}
              className={`flex flex-col items-center pb-2.5 transition-colors focus:outline-none ${
                isActive
                  ? 'border-b-2 border-ink text-ink'
                  : 'border-b-2 border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              <span className="text-[11px] font-medium">{d.day}</span>
              <span className="mt-0.5 text-xs font-semibold">{d.dateNum}</span>
            </button>
          );
        })}
      </div>

      {dayTasks.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-xs text-ink-muted">No scheduled time blocks for this day.</p>
          <Link
            to="/planner"
            className="mt-2 inline-block text-xs font-medium text-accent-blue hover:opacity-80"
          >
            Schedule in Planner →
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {groups
            .filter((g) => g.events.length > 0)
            .map((group) => (
              <div key={group.period} className="space-y-2">
                <p className="text-xs font-medium text-ink-muted">{group.period}</p>
                <div className="space-y-2">
                  {group.events.map((event, idx) => {
                    const isHighlight = idx === 0;
                    const done = event.status === 'done';
                    const timeStr = new Date(event.scheduled_start).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={event.id}
                        className={`rounded-2xl p-3.5 transition-colors ${
                          isHighlight
                            ? 'bg-today-bg text-today-text'
                            : 'border border-border-subtle bg-surface-elevated text-ink'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex w-16 shrink-0 flex-col gap-1.5">
                            <span
                              className={`text-xs font-semibold ${
                                isHighlight ? 'text-today-text' : 'text-ink'
                              }`}
                            >
                              {timeStr}
                            </span>
                            <span
                              className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                                isHighlight
                                  ? 'bg-white/35 text-today-text'
                                  : 'bg-surface text-ink-muted'
                              }`}
                            >
                              {event.category}
                            </span>
                          </div>

                          <div className="flex min-w-0 flex-1 items-start gap-2">
                            <span
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                done
                                  ? isHighlight
                                    ? 'border-today-text bg-today-text text-today-bg'
                                    : 'border-accent-teal bg-accent-teal text-white'
                                  : isHighlight
                                  ? 'border-today-text/50'
                                  : 'border-border-strong'
                              }`}
                            >
                              {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </span>
                            <p
                              className={`text-xs font-semibold leading-snug ${
                                isHighlight ? 'text-today-text' : 'text-ink'
                              } ${done ? 'line-through opacity-65' : ''}`}
                            >
                              {event.title}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
        </div>
      )}
    </Card>
  );
}
