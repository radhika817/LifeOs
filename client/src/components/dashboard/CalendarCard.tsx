import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { Card } from '../ui';
import type { CalendarDayTab, CalendarGroup } from '../../data/mock';

interface CalendarCardProps {
  days: CalendarDayTab[];
  timeline: CalendarGroup[];
}

export function CalendarCard({ days, timeline }: CalendarCardProps) {
  const defaultActive = days.find((d) => d.active)?.date ?? days[0]?.date;
  const [activeDate, setActiveDate] = useState<number>(defaultActive);

  return (
    <Card padding="lg" interactive>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-white">Calendar</h2>
        <button
          type="button"
          aria-label="Add calendar event"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-canvas transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-white/40"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
        </button>
      </div>

      {/* Week Day Tabs */}
      <div className="mt-5 grid grid-cols-7 border-b border-white/[0.08] text-center">
        {days.map((d) => {
          const isActive = d.date === activeDate;
          return (
            <button
              key={d.date}
              type="button"
              onClick={() => setActiveDate(d.date)}
              className={`flex flex-col items-center pb-2.5 transition-colors focus:outline-none ${
                isActive
                  ? 'border-b-2 border-white text-white'
                  : 'border-b-2 border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              <span className="text-[11px] font-medium">{d.day}</span>
              <span className="mt-0.5 text-xs font-semibold">{d.date}</span>
            </button>
          );
        })}
      </div>

      {/* Timeline Groups */}
      <div className="mt-4 space-y-4">
        {timeline.map((group) => (
          <div key={group.period} className="space-y-2">
            <p className="text-xs font-medium text-slate-500">{group.period}</p>

            <div className="space-y-2">
              {group.events.map((event) => {
                const isHighlight = Boolean(event.highlight);
                return (
                  <div
                    key={event.id}
                    className={`rounded-2xl p-3.5 transition-colors ${
                      isHighlight
                        ? 'bg-[#E89B8B] text-[#1A1412]'
                        : 'border border-white/[0.06] bg-white/[0.04] text-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Time + Tag */}
                      <div className="flex w-16 shrink-0 flex-col justify-between gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            isHighlight ? 'text-[#2B1F1C]' : 'text-slate-300'
                          }`}
                        >
                          {event.time}
                        </span>
                        {event.tag && (
                          <span
                            className={`inline-flex w-fit rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              isHighlight
                                ? 'bg-white/35 text-[#1A1412]'
                                : 'bg-white/[0.08] text-slate-300'
                            }`}
                          >
                            {event.tag}
                          </span>
                        )}
                      </div>

                      {/* Event Body */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              event.completed
                                ? isHighlight
                                  ? 'border-[#1A1412] bg-[#1A1412] text-[#E89B8B]'
                                  : 'border-slate-300 bg-slate-300 text-canvas'
                                : isHighlight
                                ? 'border-[#1A1412]/40'
                                : 'border-white/25'
                            }`}
                          >
                            {event.completed && (
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            )}
                          </span>

                          <p
                            className={`text-xs font-semibold leading-snug ${
                              isHighlight ? 'text-[#1A1412]' : 'text-slate-100'
                            }`}
                          >
                            {event.title}
                          </p>
                        </div>

                        {event.subItems && event.subItems.length > 0 && (
                          <ul
                            className={`mt-1.5 space-y-0.5 pl-6 text-[11px] ${
                              isHighlight ? 'text-[#2B1F1C]/85' : 'text-slate-400'
                            }`}
                          >
                            {event.subItems.map((sub) => (
                              <li key={sub}>- {sub}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

