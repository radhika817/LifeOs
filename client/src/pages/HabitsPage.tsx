import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, Flame, Link2, Plus, Sparkles } from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { getHabitIcon } from '../components/habits/habitIcons';
import { HabitDetailModal } from '../components/habits/HabitDetailModal';
import { HabitModal, type HabitSubmitPayload } from '../components/habits/HabitModal';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import type { ApiHabit } from '../types/api';

function TodayProgressRing({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const radius = 20;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface px-3.5 py-2">
      <div className="relative h-12 w-12 shrink-0">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
          <circle
            cx="24"
            cy="24"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="4.5"
          />
          <circle
            cx="24"
            cy="24"
            r={radius}
            fill="none"
            stroke="#6EE7B7"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold text-ink">
          {pct}%
        </span>
      </div>
      <div>
        <p className="text-xs font-semibold text-ink">
          {done}/{total} done today
        </p>
        <p className="text-[11px] text-ink-muted">Daily habit ring</p>
      </div>
    </div>
  );
}

export function HabitsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<ApiHabit | null>(null);
  const [detailHabitId, setDetailHabitId] = useState<string | null>(null);

  const [stackAnchorId, setStackAnchorId] = useState('');
  const [stackTargetId, setStackTargetId] = useState('');

  const { data: habits = [], isLoading } = useQuery({
    queryKey: ['habits'],
    queryFn: async () => {
      const res = await apiFetch<{ habits: ApiHabit[] }>('/api/habits');
      return res.habits;
    },
  });

  const detailHabit = habits.find((h) => h.id === detailHabitId) ?? null;

  const logTodayMutation = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      apiFetch(`/api/habits/${id}/log`, {
        method: 'POST',
        body: JSON.stringify({ completed }),
      }),
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: ['habits'] });
      const prev = queryClient.getQueryData<ApiHabit[]>(['habits']);
      if (prev) {
        queryClient.setQueryData<ApiHabit[]>(
          ['habits'],
          prev.map((h) => {
            if (h.id !== id) return h;
            const nextLogs = h.logs.map((l, idx) =>
              idx === h.logs.length - 1 ? { ...l, completed } : l
            );
            return {
              ...h,
              todayDone: completed,
              currentStreak: completed
                ? h.currentStreak + (h.todayDone ? 0 : 1)
                : Math.max(0, h.currentStreak - 1),
              logs: nextLogs,
            };
          })
        );
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['habits'], ctx.prev);
      showToast(err instanceof Error ? err.message : 'Failed to log habit', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: HabitSubmitPayload) =>
      apiFetch<{ habit: ApiHabit }>('/api/habits', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setModalOpen(false);
      showToast('Habit created', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to create habit', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<HabitSubmitPayload> & { archived?: boolean };
    }) =>
      apiFetch<{ habit: ApiHabit }>(`/api/habits/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setEditingHabit(null);
      showToast('Habit updated', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to update habit', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/habits/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDetailHabitId(null);
      showToast('Habit deleted', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to delete habit', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['habits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const doneToday = habits.filter((h) => h.todayDone).length;
  const bestStreak =
    habits.length > 0 ? Math.max(...habits.map((h) => h.currentStreak)) : 0;
  const avgSuccess =
    habits.length > 0
      ? Math.round(
          habits.reduce((sum, h) => sum + h.successRate, 0) / habits.length
        )
      : 0;

  const habitMap = new Map(habits.map((h) => [h.id, h]));
  const stackedHabits = habits.filter(
    (h) => h.stacked_after_habit_id && habitMap.has(h.stacked_after_habit_id)
  );

  function handleCreateStack() {
    if (!stackAnchorId || !stackTargetId || stackAnchorId === stackTargetId) {
      showToast('Select two different habits to stack', 'error');
      return;
    }
    updateMutation.mutate(
      { id: stackTargetId, payload: { stacked_after_habit_id: stackAnchorId } },
      {
        onSuccess: () => {
          setStackAnchorId('');
          setStackTargetId('');
        },
      }
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Habits
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Build daily consistency and stack routines effortlessly
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <TodayProgressRing done={doneToday} total={habits.length} />
          <Button
            variant="primary"
            onClick={() => {
              setEditingHabit(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New habit
          </Button>
        </div>
      </div>

      {/* Top Stat Tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card padding="md" interactive>
          <p className="text-xs uppercase tracking-wider text-ink-muted">
            Done Today
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-accent-mint">
            {doneToday}/{habits.length}
          </p>
        </Card>

        <Card padding="md" interactive>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-muted">
            <Flame className="h-3.5 w-3.5 text-accent-coral" />
            Best Current Streak
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-ink">
            {bestStreak}d
          </p>
        </Card>

        <Card padding="md" interactive>
          <p className="text-xs uppercase tracking-wider text-ink-muted">
            Success Rate (30d)
          </p>
          <p className="mt-2 font-display text-3xl font-bold text-accent-teal">
            {avgSuccess}%
          </p>
        </Card>
      </div>

      {/* Habit List */}
      {isLoading ? (
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          <div className="h-20 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
          <div className="h-20 animate-pulse rounded-2xl border border-border-subtle bg-surface" />
        </div>
      ) : habits.length === 0 ? (
        <Card padding="lg" className="flex flex-col items-center py-12 text-center">
          <Sparkles className="h-10 w-10 text-ink-muted" />
          <h2 className="mt-3 font-display text-base font-semibold text-ink">
            No habits yet
          </h2>
          <p className="mt-1 text-sm text-ink-muted">
            Create your first daily habit to start building a streak.
          </p>
          <Button
            variant="primary"
            className="mt-4"
            onClick={() => {
              setEditingHabit(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New habit
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {habits.map((habit) => {
            const Icon = getHabitIcon(habit.icon);
            return (
              <Card
                key={habit.id}
                padding="md"
                interactive
                className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  {/* One-tap mark done today button */}
                  <button
                    type="button"
                    aria-label={`Mark "${habit.name}" as ${
                      habit.todayDone ? 'not done' : 'done'
                    } today`}
                    onClick={() =>
                      logTodayMutation.mutate({
                        id: habit.id,
                        completed: !habit.todayDone,
                      })
                    }
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all ${
                      habit.todayDone
                        ? 'border-accent-mint bg-accent-mint text-canvas shadow-[0_0_16px_rgba(110,231,183,0.4)]'
                        : 'border-border-strong bg-surface-elevated text-transparent hover:border-accent-mint/60'
                    }`}
                  >
                    <Check className="h-4 w-4 stroke-[3]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailHabitId(habit.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-accent-teal">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink hover:text-accent-blue">
                        {habit.name}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {habit.frequency} · {habit.successRate}% rate
                      </p>
                    </div>
                  </button>
                </div>

                {/* 7-day dot row + streak badge */}
                <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                  <div className="flex items-center gap-1.5" aria-label="Last 7 days">
                    {habit.logs.map((day) => (
                      <div
                        key={day.log_date}
                        className="flex flex-col items-center gap-1"
                        title={`${day.log_date}: ${
                          day.completed ? 'Done' : day.logged ? 'Missed' : 'Not logged'
                        }`}
                      >
                        <span
                          className={`h-3 w-3 rounded-full border ${
                            day.completed
                              ? 'border-accent-mint bg-accent-mint'
                              : day.logged
                              ? 'border-accent-coral/60 bg-accent-coral/25'
                              : 'border-border-strong bg-transparent'
                          }`}
                        />
                        <span className="text-[10px] text-ink-muted">
                          {day.weekday?.charAt(0)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <Badge variant="coral" className="shrink-0">
                    <Flame className="h-3.5 w-3.5 text-accent-coral" />
                    {habit.currentStreak}d
                  </Badge>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Habit Stacking Section */}
      {habits.length >= 2 && (
        <Card padding="lg">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-accent-purple" />
            <h2 className="font-display text-base font-semibold text-ink">
              Habit Stacking
            </h2>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Chain a new habit right after an established anchor habit.
          </p>

          {stackedHabits.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2.5">
              {stackedHabits.map((h) => {
                const anchor = habitMap.get(h.stacked_after_habit_id!);
                if (!anchor) return null;
                return (
                  <div
                    key={h.id}
                    className="inline-flex items-center gap-2 rounded-full border border-accent-purple/30 bg-accent-purple/10 px-3.5 py-1.5 text-xs text-ink"
                  >
                    <span className="text-ink-muted">After</span>
                    <span className="font-semibold text-ink">{anchor.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-accent-purple" />
                    <span className="font-semibold text-accent-teal">{h.name}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <select
              value={stackAnchorId}
              onChange={(e) => setStackAnchorId(e.target.value)}
              aria-label="Anchor habit"
              className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-3 text-xs text-ink focus:outline-none"
            >
              <option value="">After habit...</option>
              {habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            <ArrowRight className="h-4 w-4 text-ink-muted" />

            <select
              value={stackTargetId}
              onChange={(e) => setStackTargetId(e.target.value)}
              aria-label="Stacked habit"
              className="h-9 rounded-xl border border-border-subtle bg-surface-elevated px-3 text-xs text-ink focus:outline-none"
            >
              <option value="">Do habit...</option>
              {habits.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleCreateStack}
              disabled={updateMutation.isPending}
            >
              Link stack
            </Button>
          </div>
        </Card>
      )}

      {/* New / Edit Modal */}
      <HabitModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingHabit(null);
        }}
        initialHabit={editingHabit}
        allHabits={habits}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmit={(payload) => {
          if (editingHabit) {
            updateMutation.mutate({ id: editingHabit.id, payload });
          } else {
            createMutation.mutate(payload);
          }
        }}
      />

      {/* Detail Drawer / Modal */}
      <HabitDetailModal
        habit={detailHabit}
        onClose={() => setDetailHabitId(null)}
        onEdit={(h) => {
          setEditingHabit(h);
          setModalOpen(true);
        }}
        onArchive={(h) => {
          updateMutation.mutate(
            { id: h.id, payload: { archived: true } },
            { onSuccess: () => setDetailHabitId(null) }
          );
        }}
        onDelete={(h) => deleteMutation.mutate(h.id)}
        isDeleting={deleteMutation.isPending}
      />
    </div>
  );
}

