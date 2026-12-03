import { AlertCircle, BookOpen, CalendarClock, Clock, Sparkles, Target } from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import type { BriefingInsight } from '../../data/mock';

interface BriefingCardProps {
  insights: BriefingInsight[];
}

const iconMap = {
  alert: AlertCircle,
  clock: Clock,
  book: BookOpen,
  target: Target,
};

const toneClasses: Record<BriefingInsight['tone'], string> = {
  coral: 'bg-accent-coral/15 text-accent-coral',
  blue: 'bg-accent-blue/15 text-accent-blue',
  teal: 'bg-accent-teal/15 text-accent-teal',
  purple: 'bg-accent-purple/15 text-accent-purple',
};

export function BriefingCard({ insights }: BriefingCardProps) {
  return (
    <Card
      className="relative overflow-hidden border-accent-blue/35 bg-gradient-to-br from-surface via-surface to-accent-blue/[0.07] shadow-[0_0_32px_-8px_rgba(59,130,246,0.35)]"
      padding="lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-blue/15 text-accent-blue">
            <Sparkles className="h-4 w-4" />
          </div>
          <h2 className="font-display text-lg font-semibold text-white">
            AI Daily Briefing
          </h2>
        </div>
        <Badge variant="blue">Live Summary</Badge>
      </div>

      <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {insights.map((insight) => {
          const Icon = iconMap[insight.icon];
          return (
            <li
              key={insight.id}
              className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${toneClasses[insight.tone]}`}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="text-sm text-slate-200">{insight.text}</span>
            </li>
          );
        })}
      </ul>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button variant="primary" size="md">
          <CalendarClock className="h-4 w-4" />
          Suggested schedule
        </Button>
        <Button variant="ghost" size="md">
          Reschedule my day
        </Button>
      </div>
    </Card>
  );
}

