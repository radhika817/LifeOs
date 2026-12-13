import { CalendarClock, Check } from 'lucide-react';
import { Badge, Card } from '../ui';
import type { ApiTask } from '../../types/api';

interface PlannerTimelineViewProps {
  selectedDate: string;
  tasks: ApiTask[];
  onToggleTask: (id: string) => void;
  onEditTask: (task: ApiTask) => void;
}

const TIMELINE_GROUPS = [
  { label: 'Morning', hours: [6, 7, 8, 9, 10, 11] },
  { label: 'Noon', hours: [12, 13, 14, 15, 16] },
  { label: 'Evening', hours: [17, 18, 19, 20, 21, 22, 23] },
];

function formatHour(hour: number): string {
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function formatTimeRange(startIso: string, endIso: string | null): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return endIso ? `${fmt(startIso)} – ${fmt(endIso)}` : fmt(startIso);
}

export function PlannerTimelineView({
  selectedDate,
  tasks,
  onToggleTask,
  onEditTask,
}: PlannerTimelineViewProps) {
  const dayTasks = tasks.filter((t) => t.due_date === selectedDate);
  const scheduled = dayTasks.filter((t) => Boolean(t.scheduled_start));
  const unscheduled = dayTasks.filter((t) => !t.scheduled_start);

  const tasksByHour = new Map<number, ApiTask[]>();
  for (const task of scheduled) {
    if (!task.scheduled_start) continue;
    const h = new Date(task.scheduled_start).getHours();
    const list = tasksByHour.get(h) ?? [];
    list.push(task);
    tasksByHour.set(h, list);
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Timeline 6 AM - 11 PM */}
      <Card padding="lg" className="lg:col-span-2">
        <h2 className="font-display text-base font-semibold text-ink">
          Day Timeline
        </h2>

        <div className="mt-4 space-y-6">
          {TIMELINE_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {group.label}
              </p>
              <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-elevated">
                {group.hours.map((hour) => {
                  const hourTasks = tasksByHour.get(hour) ?? [];
                  return (
                    <div
                      key={hour}
                      className="flex min-h-[44px] items-start gap-3 px-3 py-2"
                    >
                      <span className="w-14 shrink-0 pt-0.5 text-xs font-medium text-ink-muted">
                        {formatHour(hour)}
                      </span>
                      <div className="flex-1 space-y-1.5">
                        {hourTasks.map((task) => {
                          const done = task.status === 'done';
                          return (
                            <div
                              key={task.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-accent-blue/30 bg-accent-blue/15 px-3 py-2"
                            >
                              <button
                                type="button"
                                onClick={() => onToggleTask(task.id)}
                                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                              >
                                <span
                                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                    done
                                      ? 'border-accent-teal bg-accent-teal text-canvas'
                                      : 'border-white/40'
                                  }`}
                                >
                                  {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                </span>
                                <span
                                  className={`truncate text-xs font-medium ${
                                    done ? 'text-ink-muted line-through' : 'text-white'
                                  }`}
                                >
                                  {task.title}
                                </span>
                              </button>

                              <div className="flex shrink-0 items-center gap-2">
                                {task.scheduled_start && (
                                  <span className="text-[11px] text-accent-blue">
                                    {formatTimeRange(
                                      task.scheduled_start,
                                      task.scheduled_end
                                    )}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  className="text-[11px] text-ink-muted hover:text-ink"
                                >
                                  Edit
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Unscheduled Side List */}
      <Card padding="lg" className="h-fit">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-ink">
            Unscheduled
          </h2>
          <Badge variant="neutral">{unscheduled.length}</Badge>
        </div>

        {unscheduled.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-6 text-center">
            <CalendarClock className="h-8 w-8 text-ink-muted" />
            <p className="mt-2 text-xs text-ink-muted">
              All tasks for this day are scheduled.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {unscheduled.map((task) => {
              const done = task.status === 'done';
              return (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        done
                          ? 'border-accent-teal bg-accent-teal text-canvas'
                          : 'border-border-strong'
                      }`}
                    >
                      {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>
                    <span
                      className={`truncate text-xs font-medium ${
                        done ? 'text-ink-muted line-through' : 'text-ink'
                      }`}
                    >
                      {task.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="shrink-0 text-[11px] text-accent-blue hover:text-blue-400"
                  >
                    Schedule
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}

