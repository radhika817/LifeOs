import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, RefreshCw, Sparkles } from 'lucide-react';
import { ActionProposalCard } from '../assistant/ActionProposalCard';
import { Badge, Button, Card, Modal } from '../ui';
import { useToast } from '../../context/ToastContext';
import { apiFetch } from '../../lib/api';
import type { BriefingResponse } from '../../types/api';

const toneDot: Record<string, string> = {
  coral: 'bg-accent-coral',
  blue: 'bg-accent-blue',
  teal: 'bg-accent-teal',
  purple: 'bg-accent-purple',
};

export function BriefingCard() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['agent-briefing'],
    queryFn: () => apiFetch<BriefingResponse>('/api/agent/briefing'),
  });

  const refreshMutation = useMutation({
    mutationFn: () => apiFetch<BriefingResponse>('/api/agent/briefing?refresh=true'),
    onSuccess: (fresh) => {
      queryClient.setQueryData(['agent-briefing'], fresh);
      showToast('Morning briefing refreshed', 'success');
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/agent/actions/${id}/confirm`, { method: 'POST' }),
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Action applied to Planner', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to confirm', 'error');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/agent/actions/${id}/reject`, { method: 'POST' }),
    onSuccess: () => {
      refetch();
      showToast('Action rejected', 'info');
    },
  });

  const confirmAllMutation = useMutation({
    mutationFn: (ids: string[]) =>
      apiFetch('/api/agent/actions/confirm-all', {
        method: 'POST',
        body: JSON.stringify({ action_ids: ids }),
      }),
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('All suggested actions applied', 'success');
    },
  });

  const pendingCount = data?.actions.filter((a) => a.status === 'pending').length ?? 0;

  return (
    <>
      <Card
        padding="md"
        className="border-accent-blue/30 bg-gradient-to-br from-surface via-surface to-accent-blue/[0.06]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-accent-blue" />
            <h2 className="font-display text-sm font-semibold text-ink">
              Morning Briefing
            </h2>
            {data && (
              <Badge variant={data.source === 'ai' ? 'blue' : 'neutral'}>
                {data.source === 'ai' ? 'AI' : 'Summary'}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={isFetching || refreshMutation.isPending}
              onClick={() => refreshMutation.mutate()}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  refreshMutation.isPending ? 'animate-spin' : ''
                }`}
              />
              Refresh
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => setScheduleOpen(true)}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Suggested schedule {pendingCount > 0 ? `(${pendingCount})` : ''}
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="h-8 animate-pulse rounded-xl bg-white/[0.05]" />
            <div className="h-8 animate-pulse rounded-xl bg-white/[0.05]" />
          </div>
        ) : (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(data?.bullets ?? []).map((b) => (
              <li
                key={b.id}
                className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs text-ink"
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    toneDot[b.tone] ?? 'bg-accent-blue'
                  }`}
                />
                <span>{b.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Suggested Schedule"
        maxWidthClass="sm:max-w-xl"
      >
        {data && data.actions.length > 0 ? (
          <ActionProposalCard
            actions={data.actions}
            isBusy={
              confirmMutation.isPending ||
              rejectMutation.isPending ||
              confirmAllMutation.isPending
            }
            onConfirm={(id) => confirmMutation.mutate(id)}
            onReject={(id) => rejectMutation.mutate(id)}
            onConfirmAll={(ids) => confirmAllMutation.mutate(ids)}
          />
        ) : (
          <p className="py-6 text-center text-sm text-slate-400">
            No pending suggested schedule actions right now. Ask the AI Assistant to plan your day!
          </p>
        )}
      </Modal>
    </>
  );
}

