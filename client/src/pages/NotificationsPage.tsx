import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CheckCheck,
  Clock,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, IconButton } from '../components/ui';
import { apiFetch } from '../lib/api';
import type { ApiNotification, NotificationType } from '../types/api';

const typeIconMap: Record<NotificationType, typeof Bell> = {
  briefing: Sparkles,
  reminder: Clock,
  carry_over: CalendarClock,
  weekly_review: BarChart3,
  system: Bell,
};

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ['notifications-page', unreadOnly],
    queryFn: async () => {
      const res = await apiFetch<{ notifications: ApiNotification[] }>(
        `/api/notifications?limit=50&unread=${unreadOnly}`
      );
      return res.notifications;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/notifications/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] });
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Morning briefings, task reminders, carry-over proposals, and weekly reviews
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
            <button
              type="button"
              onClick={() => setUnreadOnly(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                !unreadOnly ? 'bg-[#2563EB] text-white' : 'text-ink-muted'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setUnreadOnly(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                unreadOnly ? 'bg-[#2563EB] text-white' : 'text-ink-muted'
              }`}
            >
              Unread
            </button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-2xl bg-surface" />
          <div className="h-20 animate-pulse rounded-2xl bg-surface" />
        </div>
      ) : notifications.length === 0 ? (
        <Card padding="lg" className="flex flex-col items-center py-14 text-center">
          <Bell className="h-10 w-10 text-ink-muted" />
          <p className="mt-3 text-sm text-ink-muted">
            {unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const Icon = typeIconMap[n.type] ?? Bell;
            return (
              <Card
                key={n.id}
                padding="md"
                interactive
                className={`flex items-start justify-between gap-4 ${
                  !n.read_at ? 'border-accent-blue/35 bg-accent-blue/[0.04]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!n.read_at) markReadMutation.mutate(n.id);
                    if (n.link) navigate(n.link);
                  }}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-accent-teal">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{n.title}</p>
                      <Badge variant="neutral">{n.type.replace('_', ' ')}</Badge>
                      {!n.read_at && <Badge variant="blue">Unread</Badge>}
                    </div>
                    {n.body && (
                      <p className="mt-1 text-xs text-ink-muted">{n.body}</p>
                    )}
                    <p className="mt-1.5 text-[11px] text-ink-muted">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </button>

                <IconButton
                  label="Delete notification"
                  onClick={() => deleteMutation.mutate(n.id)}
                  className="shrink-0 hover:text-accent-coral"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </IconButton>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

