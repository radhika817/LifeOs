import { Plus } from 'lucide-react';
import { Card } from '../ui';
import type { IntegrationItem } from '../../data/mock';

interface IntegrationsCardProps {
  integrations: IntegrationItem[];
}

export function IntegrationsCard({ integrations }: IntegrationsCardProps) {
  return (
    <Card padding="lg" interactive>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold text-white">
          Integrations
        </h2>
        <button
          type="button"
          className="text-xs font-medium text-accent-blue transition-colors hover:text-blue-400"
        >
          View all
        </button>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-3">
        {integrations.map((item) => (
          <button
            key={item.id}
            type="button"
            className="group flex flex-col items-center gap-1.5 focus:outline-none"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl border text-sm font-bold shadow-sm transition-transform duration-150 group-hover:scale-105 ${item.bgClass} ${
                item.textClass ?? 'text-white'
              }`}
            >
              {item.isAdd ? (
                <Plus className="h-5 w-5" />
              ) : (
                <span>{item.initials}</span>
              )}
            </div>
            <span className="truncate text-[11px] font-medium text-slate-400 group-hover:text-slate-200">
              {item.name}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

