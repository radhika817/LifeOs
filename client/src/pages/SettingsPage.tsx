import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Shield,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Card, Modal, ThemeSwitcher } from '../components/ui';
import { ApiTokensSection } from '../components/settings/ApiTokensSection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import type { ApiAgentAction, ApiMemory, UserSettings } from '../types/api';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
  'UTC',
];

const statusBadgeVariant: Record<
  ApiAgentAction['status'],
  'mint' | 'coral' | 'blue' | 'neutral'
> = {
  applied: 'mint',
  confirmed: 'mint',
  rejected: 'coral',
  pending: 'blue',
};

export function SettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const timezoneOptions = Array.from(
    new Set([browserTz, ...COMMON_TIMEZONES].filter(Boolean))
  );

  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ['user-settings'],
    queryFn: async () => {
      const res = await apiFetch<{ settings: UserSettings }>('/api/settings');
      return res.settings;
    },
  });

  const { data: memories = [] } = useQuery({
    queryKey: ['memories'],
    queryFn: async () => {
      const res = await apiFetch<{ memories: ApiMemory[] }>('/api/memories');
      return res.memories;
    },
  });

  const { data: actions = [], isLoading: actionsLoading } = useQuery({
    queryKey: ['agent-activity'],
    queryFn: async () => {
      const res = await apiFetch<{ actions: ApiAgentAction[] }>('/api/agent/actions');
      return res.actions;
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (patch: Partial<UserSettings>) =>
      apiFetch<{ settings: UserSettings }>('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: ['user-settings'] });
      const prev = queryClient.getQueryData<UserSettings>(['user-settings']);
      if (prev) {
        queryClient.setQueryData<UserSettings>(['user-settings'], {
          ...prev,
          ...patch,
        });
      }
      return { prev };
    },
    onSuccess: (res) => {
      queryClient.setQueryData(['user-settings'], res.settings);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    },
    onError: (err, _patch, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['user-settings'], ctx.prev);
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    },
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/memories/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memories'] });
      showToast('Memory deleted', 'success');
    },
  });

  const confirmActionMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/agent/actions/${id}/confirm`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-actions-audit'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['memories'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      showToast('Action applied', 'success');
    },
    onError: () => showToast('Failed to apply action', 'error'),
  });

  const rejectActionMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/agent/actions/${id}/reject`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agent-actions-audit'] });
      showToast('Action rejected', 'info');
    },
    onError: () => showToast('Failed to reject action', 'error'),
  });

  const clearHistoryMutation = useMutation({
    mutationFn: () =>
      apiFetch<void>('/api/settings/agent-history', { method: 'DELETE' }),
    onSuccess: () => {
      setConfirmClearOpen(false);
      queryClient.invalidateQueries({ queryKey: ['agent-activity'] });
      queryClient.invalidateQueries({ queryKey: ['agent-history'] });
      showToast('Agent history deleted', 'success');
    },
  });

  function patchField(patch: Partial<UserSettings>) {
    updateSettingsMutation.mutate(patch);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage preferences, background schedules, AI privacy, and agent audit history
          </p>
        </div>

        {savedNotice && (
          <Badge variant="mint" className="py-1">
            <Check className="h-3.5 w-3.5" />
            Saved
          </Badge>
        )}
      </div>

      {/* 1. Profile */}
      <Card padding="lg">
        <h2 className="font-display text-base font-semibold text-ink">Profile</h2>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-ink-muted">Name</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Email</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">Plan</dt>
            <dd className="mt-0.5 text-sm font-semibold text-accent-teal">{user?.plan}</dd>
          </div>
        </dl>
      </Card>

      {/* 2. Preferences & 3. Notifications */}
      {settingsLoading || !settings ? (
        <div className="h-64 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
      ) : (
        <>
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-accent-blue" />
              <h2 className="font-display text-base font-semibold text-ink">
                Preferences & Working Hours
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <span className="block text-xs font-medium text-ink-muted">Theme</span>
                <div className="mt-1.5">
                  <ThemeSwitcher />
                </div>
              </div>
              <div>
                <label htmlFor="pref-tz" className="block text-xs font-medium text-ink-muted">
                  Timezone
                </label>
                <select
                  id="pref-tz"
                  value={settings.timezone}
                  onChange={(e) => patchField({ timezone: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:outline-none"
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pref-ws" className="block text-xs font-medium text-ink-muted">
                  Working Hours Start
                </label>
                <input
                  id="pref-ws"
                  type="time"
                  value={settings.working_hours_start}
                  onChange={(e) => patchField({ working_hours_start: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="pref-we" className="block text-xs font-medium text-ink-muted">
                  Working Hours End
                </label>
                <input
                  id="pref-we"
                  type="time"
                  value={settings.working_hours_end}
                  onChange={(e) => patchField({ working_hours_end: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:outline-none"
                />
              </div>
            </div>
          </Card>

          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-accent-teal" />
              <h2 className="font-display text-base font-semibold text-ink">
                Notifications & Background Schedules
              </h2>
            </div>

            <div className="divide-y divide-border-subtle">
              {/* Morning Briefing */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">Morning Briefing</p>
                  <p className="text-xs text-ink-muted">Daily summary & suggested schedule</p>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="time"
                    aria-label="Briefing time"
                    value={settings.briefing_time}
                    onChange={(e) => patchField({ briefing_time: e.target.value })}
                    className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink"
                  />
                  <input
                    type="checkbox"
                    aria-label="Enable morning briefing"
                    checked={settings.briefing_enabled}
                    onChange={(e) => patchField({ briefing_enabled: e.target.checked })}
                    className="h-4 w-4 accent-accent-blue"
                  />
                </div>
              </div>

              {/* Weekly Review */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">Weekly Review</p>
                  <p className="text-xs text-ink-muted">Automated analytics & habit summary</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Weekly review day"
                    value={settings.weekly_review_day}
                    onChange={(e) =>
                      patchField({
                        weekly_review_day: e.target.value as UserSettings['weekly_review_day'],
                      })
                    }
                    className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink"
                  >
                    {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(
                      (d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      )
                    )}
                  </select>
                  <input
                    type="time"
                    aria-label="Weekly review time"
                    value={settings.weekly_review_time}
                    onChange={(e) => patchField({ weekly_review_time: e.target.value })}
                    className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink"
                  />
                  <input
                    type="checkbox"
                    aria-label="Enable weekly review"
                    checked={settings.weekly_review_enabled}
                    onChange={(e) => patchField({ weekly_review_enabled: e.target.checked })}
                    className="h-4 w-4 accent-accent-blue"
                  />
                </div>
              </div>

              {/* Reminders */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">Task & Habit Reminders</p>
                  <p className="text-xs text-ink-muted">Lead minutes before scheduled start</p>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    aria-label="Reminder lead minutes"
                    value={settings.reminder_lead_minutes}
                    onChange={(e) =>
                      patchField({ reminder_lead_minutes: Number(e.target.value) || 15 })
                    }
                    className="h-9 w-20 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink"
                  />
                  <input
                    type="checkbox"
                    aria-label="Enable reminders"
                    checked={settings.reminders_enabled}
                    onChange={(e) => patchField({ reminders_enabled: e.target.checked })}
                    className="h-4 w-4 accent-accent-blue"
                  />
                </div>
              </div>

              {/* Carry-over */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-medium text-ink">Unfinished Task Carry-Over</p>
                  <p className="text-xs text-ink-muted">
                    Proposes moving yesterday&apos;s unfinished tasks (never moves silently)
                  </p>
                </div>
                <input
                  type="checkbox"
                  aria-label="Enable carry-over proposals"
                  checked={settings.carry_over_enabled}
                  onChange={(e) => patchField({ carry_over_enabled: e.target.checked })}
                  className="h-4 w-4 accent-accent-blue"
                />
              </div>

              {/* Quiet Hours */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
                <div>
                  <p className="text-sm font-medium text-ink">Quiet Hours</p>
                  <p className="text-xs text-ink-muted">Suppress notifications during sleep</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label="Quiet hours start"
                    value={settings.quiet_hours_start ?? '22:30'}
                    onChange={(e) => patchField({ quiet_hours_start: e.target.value })}
                    className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink"
                  />
                  <span className="text-xs text-ink-muted">to</span>
                  <input
                    type="time"
                    aria-label="Quiet hours end"
                    value={settings.quiet_hours_end ?? '07:00'}
                    onChange={(e) => patchField({ quiet_hours_end: e.target.value })}
                    className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-2.5 text-xs text-ink"
                  />
                </div>
              </div>
            </div>
          </Card>

          {/* 4. AI & Privacy */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-accent-purple" />
              <h2 className="font-display text-base font-semibold text-ink">
                AI & Privacy
              </h2>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated p-3.5">
              <div>
                <p className="text-sm font-medium text-ink">
                  Let agents use my notes as context
                </p>
                <p className="text-xs text-ink-muted">
                  Allow Memory Agent to search Second Brain notes during chat
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Let agents use my notes as context"
                checked={settings.ai_use_notes_context}
                onChange={(e) => patchField({ ai_use_notes_context: e.target.checked })}
                className="h-4 w-4 accent-accent-purple"
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-accent-purple" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Saved Memories ({memories.length})
                </h3>
              </div>

              {memories.length === 0 ? (
                <p className="mt-2 text-xs text-ink-muted">No saved memories yet.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {memories.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs"
                    >
                      <span className="text-ink">{m.content}</span>
                      <button
                        type="button"
                        aria-label="Delete memory"
                        onClick={() => deleteMemoryMutation.mutate(m.id)}
                        className="text-ink-muted hover:text-accent-coral"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex justify-end border-t border-border-subtle pt-3">
              <Button
                variant="ghost"
                size="sm"
                className="text-accent-coral hover:bg-accent-coral/15 hover:text-accent-coral"
                onClick={() => setConfirmClearOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete all agent history
              </Button>
            </div>
          </Card>
        </>
      )}

      {/* 5. Agent Activity Audit Log */}
      <Card padding="lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-accent-blue" />
            <h2 className="font-display text-base font-semibold text-ink">
              Agent Activity
            </h2>
          </div>
          <Badge variant="neutral">{actions.length} actions</Badge>
        </div>

        {actionsLoading ? (
          <div className="mt-4 space-y-2">
            <div className="h-14 animate-pulse rounded-xl bg-surface-elevated" />
            <div className="h-14 animate-pulse rounded-xl bg-surface-elevated" />
          </div>
        ) : actions.length === 0 ? (
          <div className="mt-6 flex flex-col items-center py-8 text-center">
            <Bot className="h-8 w-8 text-ink-muted" />
            <p className="mt-2 text-xs text-ink-muted">
              No AI agent proposals yet.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-border-subtle">
            {actions.map((action) => (
              <li
                key={action.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold capitalize text-accent-purple">
                      {action.agent_name}
                    </span>
                    {action.source === 'mcp' && (
                      <Badge variant="blue">via MCP</Badge>
                    )}
                    <span className="text-sm font-medium text-ink">
                      {action.summary || action.action_type}
                    </span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-muted">
                    <Clock className="h-3 w-3" />
                    Proposed: {new Date(action.created_at).toLocaleString()}
                    {action.resolved_at && (
                      <span>· Resolved: {new Date(action.resolved_at).toLocaleString()}</span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {action.status === 'pending' && (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={confirmActionMutation.isPending || rejectActionMutation.isPending}
                        onClick={() => confirmActionMutation.mutate(action.id)}
                      >
                        Confirm
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={confirmActionMutation.isPending || rejectActionMutation.isPending}
                        onClick={() => rejectActionMutation.mutate(action.id)}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  <Badge variant={statusBadgeVariant[action.status] ?? 'neutral'} className="shrink-0">
                    {action.status === 'applied' && <CheckCircle2 className="h-3 w-3" />}
                    {action.status === 'rejected' && <XCircle className="h-3 w-3" />}
                    {action.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 5. API Tokens & MCP */}
      <ApiTokensSection
        mcpEnabled={settings?.mcp_enabled ?? true}
        onToggleMcpEnabled={(enabled) => patchField({ mcp_enabled: enabled })}
      />

      {/* Delete All Agent History Modal */}
      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Delete All Agent History"
        maxWidthClass="sm:max-w-sm"
      >
        <p className="text-sm text-ink-muted">
          This will permanently delete all AI chat messages and agent proposal logs. Your tasks, goals, habits, and notes will not be affected.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmClearOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="bg-none bg-red-600 hover:bg-red-500"
            disabled={clearHistoryMutation.isPending}
            onClick={() => clearHistoryMutation.mutate()}
          >
            {clearHistoryMutation.isPending ? 'Deleting...' : 'Delete History'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
