import { Plus } from 'lucide-react';
import { Badge, Card } from '../ui';
import type { IntegrationItem } from '../../data/mock';

interface IntegrationsCardProps {
  integrations: IntegrationItem[];
}

export function IntegrationsCard({ integrations }: IntegrationsCardProps) {
  return (
    <Card padding="lg">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-ink">
          Integrations
        </h2>
        <Badge variant="neutral">Coming soon</Badge>
      </div>

      <div
        className="mt-4 grid grid-cols-4 gap-3 opacity-90"
        aria-label="Integrations preview (coming soon)"
      >
        {integrations.map((item) => (
          <div
            key={item.id}
            aria-disabled="true"
            title={`${item.name} — Coming soon`}
            className="flex cursor-default flex-col items-center gap-1.5"
          >
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl border text-sm font-bold shadow-sm ${
                item.isAdd
                  ? 'border-border-subtle bg-surface-elevated text-ink'
                  : `${item.bgClass} ${item.textClass ?? 'text-white'}`
              }`}
            >
              {item.isAdd ? (
                <Plus className="h-5 w-5" />
              ) : (
                <span>{item.initials}</span>
              )}
            </div>
            <span className="truncate text-[11px] font-medium text-ink-muted">
              {item.name}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
