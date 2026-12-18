import { Brain, Calendar, Check, CheckCheck, Clock, X } from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import type { ApiAgentAction } from '../../types/api';

interface ActionProposalCardProps {
  actions: ApiAgentAction[];
  onConfirm: (id: string) => void;
  onReject: (id: string) => void;
  onConfirmAll: (ids: string[]) => void;
  isBusy?: boolean;
}

function formatTimeWindow(payload: Record<string, unknown>): string | null {
  const start = typeof payload.scheduled_start === 'string' ? payload.scheduled_start : null;
  const end = typeof payload.scheduled_end === 'string' ? payload.scheduled_end : null;
  if (!start) return null;

  const sDate = new Date(start);
  if (Number.isNaN(sDate.getTime())) return null;
  const sStr = sDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  if (!end) return sStr;
  const eDate = new Date(end);
  if (Number.isNaN(eDate.getTime())) return sStr;
  const eStr = eDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const mins = Math.round((eDate.getTime() - sDate.getTime()) / 60000);
  const dur = mins > 0 ? ` (${mins >= 60 ? `${(mins / 60).toFixed(mins % 60 === 0 ? 0 : 1)}h` : `${mins}m`})` : '';
  return `${sStr} – ${eStr}${dur}`;
}

export function ActionProposalCard({
  actions,
  onConfirm,
  onReject,
  onConfirmAll,
  isBusy = false,
}: ActionProposalCardProps) {
  const pendingIds = actions.filter((a) => a.status === 'pending').map((a) => a.id);

  return (
    <Card padding="md" className="mt-3 border-accent-blue/30 bg-surface-elevated/80">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
        <div>
          <p className="text-xs font-semibold text-ink">
            Proposed Schedule Changes ({actions.length})
          </p>
          <p className="text-[11px] text-ink-muted">
            Review before applying to your Planner
          </p>
        </div>

        {pendingIds.length > 1 && (
          <Button
            variant="primary"
            size="sm"
            disabled={isBusy}
            onClick={() => onConfirmAll(pendingIds)}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Confirm all ({pendingIds.length})
          </Button>
        )}
      </div>

      <ul className="mt-3 space-y-2.5">
        {actions.map((action) => {
          const payload = action.payload || {};
          const isMemory = action.action_type === 'save_memory';
          const title =
            (isMemory && typeof payload.content === 'string' && payload.content) ||
            (typeof payload.title === 'string' && payload.title) ||
            action.summary ||
            action.action_type;
          const dueDate = typeof payload.due_date === 'string' ? payload.due_date : null;
          const timeWindow = formatTimeWindow(payload);
          const isPending = action.status === 'pending';

          return (
            <li
              key={action.id}
              className={`flex flex-col justify-between gap-3 rounded-xl border p-3 sm:flex-row sm:items-center ${
                isMemory
                  ? 'border-accent-purple/30 bg-accent-purple/[0.08]'
                  : 'border-border-subtle bg-surface-elevated'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {isMemory && <Brain className="h-3.5 w-3.5 text-accent-purple" />}
                  <span className="text-xs font-semibold text-ink">
                    {isMemory ? `Remember this? "${title}"` : title}
                  </span>
                  <Badge variant={isMemory ? 'purple' : 'neutral'}>
                    {action.action_type.replace('_', ' ')}
                  </Badge>
                  {action.source === 'mcp' && (
                    <Badge variant="blue">via MCP</Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
                  {dueDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {dueDate}
                    </span>
                  )}
                  {timeWindow && (
                    <span className="inline-flex items-center gap-1 text-accent-blue">
                      <Clock className="h-3 w-3" />
                      {timeWindow}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {isPending ? (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => onConfirm(action.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Confirm
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => onReject(action.id)}
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </>
                ) : (
                  <Badge variant={action.status === 'applied' ? 'mint' : 'coral'}>
                    {action.status === 'applied' ? 'Applied' : 'Rejected'}
                  </Badge>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

