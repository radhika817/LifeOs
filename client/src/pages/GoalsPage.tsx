import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Button, Card, IconButton, Modal } from '../components/ui';
import { GoalModal, type GoalSubmitPayload } from '../components/goals/GoalModal';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import type { ApiGoal, ApiMilestone, GoalStatusApi, PriorityApi } from '../types/api';

const priorityBadgeClasses: Record<PriorityApi, string> = {
  critical: 'border-red-500/30 bg-red-500/15 text-red-400',
  high: 'border-amber-500/30 bg-amber-500/15 text-amber-300',
  medium: 'border-accent-blue/30 bg-accent-blue/15 text-accent-blue',
  low: 'border-white/15 bg-white/[0.06] text-slate-300',
};

const statusChipConfig: Record<
  GoalStatusApi,
  { label: string; classes: string }
> = {
  active: {
    label: 'In Progress',
    classes: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
  },
  completed: {
    label: 'Completed',
    classes: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
  },
  at_risk: {
    label: 'At Risk',
    classes: 'bg-orange-500/20 text-orange-300 border-orange-400/30',
  },
};

export function GoalsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<ApiGoal | null>(null);
  const [deletingGoal, setDeletingGoal] = useState<ApiGoal | null>(null);

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: async () => {
      const res = await apiFetch<{ goals: ApiGoal[] }>('/api/goals');
      return res.goals;
    },
  });

  const createGoalMutation = useMutation({
    mutationFn: async (payload: GoalSubmitPayload) => {
      const { newMilestones, ...goalBody } = payload;
      const { goal } = await apiFetch<{ goal: ApiGoal }>('/api/goals', {
        method: 'POST',
        body: JSON.stringify(goalBody),
      });

      for (const title of newMilestones) {
        await apiFetch<{ milestone: ApiMilestone }>(
          `/api/goals/${goal.id}/milestones`,
          {
            method: 'POST',
            body: JSON.stringify({ title }),
          }
        );
      }

      return goal;
    },
    onSuccess: (goal) => {
      setGoalModalOpen(false);
      setExpandedIds((prev) => ({ ...prev, [goal.id]: true }));
      showToast('Goal created', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to create goal', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateGoalMutation = useMutation({
    mutationFn: async ({
      id,
      payload,
    }: {
      id: string;
      payload: GoalSubmitPayload;
    }) => {
      const { newMilestones, ...goalBody } = payload;
      await apiFetch<{ goal: ApiGoal }>(`/api/goals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(goalBody),
      });

      for (const title of newMilestones) {
        await apiFetch<{ milestone: ApiMilestone }>(
          `/api/goals/${id}/milestones`,
          {
            method: 'POST',
            body: JSON.stringify({ title }),
          }
        );
      }
    },
    onSuccess: () => {
      setGoalModalOpen(false);
      setEditingGoal(null);
      showToast('Goal updated', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to update goal', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/goals/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeletingGoal(null);
      showToast('Goal deleted', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to delete goal', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const toggleMilestoneMutation = useMutation({
    mutationFn: ({
      goalId,
      milestoneId,
      completed,
    }: {
      goalId: string;
      milestoneId: string;
      completed: boolean;
    }) =>
      apiFetch<{ milestone: ApiMilestone }>(
        `/api/goals/${goalId}/milestones/${milestoneId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ completed }),
        }
      ),
    onMutate: async ({ goalId, milestoneId, completed }) => {
      await queryClient.cancelQueries({ queryKey: ['goals'] });
      const prev = queryClient.getQueryData<ApiGoal[]>(['goals']);
      if (prev) {
        queryClient.setQueryData<ApiGoal[]>(
          ['goals'],
          prev.map((g) => {
            if (g.id !== goalId) return g;
            const nextMilestones = g.milestones.map((m) =>
              m.id === milestoneId ? { ...m, completed } : m
            );
            const doneCount = nextMilestones.filter((m) => m.completed).length;
            const nextProgress =
              nextMilestones.length > 0
                ? Math.round((doneCount / nextMilestones.length) * 100)
                : g.progress;
            return {
              ...g,
              milestones: nextMilestones,
              progress: nextProgress,
              status:
                nextMilestones.length > 0 && doneCount === nextMilestones.length
                  ? 'completed'
                  : g.status === 'completed'
                  ? 'active'
                  : g.status,
            };
          })
        );
      }
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['goals'], ctx.prev);
      showToast(err instanceof Error ? err.message : 'Failed to update milestone', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const totalObjectives = goals.length;
  const totalKeyResults = goals.reduce((sum, g) => sum + g.milestones.length, 0);
  const completedCount = goals.filter((g) => g.status === 'completed').length;
  const atRiskCount = goals.filter((g) => g.status === 'at_risk').length;

  const statTiles = [
    {
      label: 'Total Objectives',
      value: totalObjectives,
      icon: Target,
      bg: 'bg-gradient-to-br from-sky-400 to-blue-600',
    },
    {
      label: 'Key Results',
      value: totalKeyResults,
      icon: TrendingUp,
      bg: 'bg-gradient-to-br from-purple-500 to-pink-500',
    },
    {
      label: 'Completed',
      value: completedCount,
      icon: CheckCircle2,
      bg: 'bg-gradient-to-br from-emerald-400 to-green-600',
    },
    {
      label: 'At Risk',
      value: atRiskCount,
      icon: AlertCircle,
      bg: 'bg-gradient-to-br from-amber-400 to-orange-600',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Goal Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track objectives, key results, and milestone progress
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => {
            setEditingGoal(null);
            setGoalModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Goal
        </Button>
      </div>

      {/* 4 Stat Tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Card key={tile.label} padding="md" interactive>
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm ${tile.bg}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-white">
                {tile.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{tile.label}</p>
            </Card>
          );
        })}
      </div>

      {/* Active Objectives */}
      <div className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-white">
          Active Objectives
        </h2>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
            <div className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
          </div>
        ) : goals.length === 0 ? (
          <Card padding="lg" className="flex flex-col items-center py-12 text-center">
            <Target className="h-10 w-10 text-slate-500" />
            <h3 className="mt-3 font-display text-base font-semibold text-white">
              No objectives yet
            </h3>
            <p className="mt-1 text-sm text-slate-400">
              Create your first goal with milestones to track your progress.
            </p>
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Goal
            </Button>
          </Card>
        ) : (
          goals.map((goal) => {
            const isExpanded = expandedIds[goal.id] ?? true;
            const statusMeta = statusChipConfig[goal.status];

            return (
              <Card key={goal.id} padding="lg" interactive>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-lg font-bold text-white">
                        {goal.title}
                      </h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          priorityBadgeClasses[goal.priority]
                        }`}
                      >
                        {goal.priority}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      {goal.category && (
                        <span className="capitalize">Category: {goal.category}</span>
                      )}
                      {goal.due_date && <span>Due: {goal.due_date}</span>}
                    </div>

                    {goal.description && (
                      <p className="mt-2 text-xs text-slate-400">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.classes}`}
                    >
                      {statusMeta.label}
                    </span>

                    <IconButton
                      label={`Edit ${goal.title}`}
                      onClick={() => {
                        setEditingGoal(goal);
                        setGoalModalOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>

                    <IconButton
                      label={`Delete ${goal.title}`}
                      onClick={() => setDeletingGoal(goal)}
                      className="hover:text-accent-coral"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>

                {/* Overall Progress (Cyan to Blue gradient) */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Overall Progress</span>
                    <span className="font-bold text-white">{goal.progress}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-accent-teal to-accent-blue transition-all duration-300"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>

                {/* Actions Row: Expand Milestones + Suggest Next Steps */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIds((prev) => ({
                        ...prev,
                        [goal.id]: !isExpanded,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white"
                  >
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                    Milestones ({goal.milestones.length})
                  </button>

                  <div className="group relative inline-block">
                    <button
                      type="button"
                      disabled
                      title="Coming with the AI agents"
                      aria-label="Suggest next steps (Coming with the AI agents)"
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-500"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Suggest next steps
                    </button>
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap rounded-lg border border-white/[0.1] bg-surface-elevated px-2.5 py-1 text-[11px] text-slate-200 shadow-card group-hover:block"
                    >
                      Coming with the AI agents
                    </span>
                  </div>
                </div>

                {/* Expandable Milestones */}
                {isExpanded && (
                  <div className="mt-3 space-y-2.5">
                    {goal.milestones.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No milestones added yet. Edit this goal to add milestones.
                      </p>
                    ) : (
                      goal.milestones.map((m) => (
                        <div
                          key={m.id}
                          className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={m.completed}
                              aria-label={`Toggle milestone "${m.title}"`}
                              onClick={() =>
                                toggleMilestoneMutation.mutate({
                                  goalId: goal.id,
                                  milestoneId: m.id,
                                  completed: !m.completed,
                                })
                              }
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                  m.completed
                                    ? 'border-fuchsia-500 bg-fuchsia-500 text-white'
                                    : 'border-white/30 bg-transparent'
                                }`}
                              >
                                {m.completed && <Check className="h-3 w-3 stroke-[3]" />}
                              </span>
                              <span
                                className={`truncate text-xs font-medium ${
                                  m.completed
                                    ? 'text-slate-400 line-through'
                                    : 'text-slate-100'
                                }`}
                              >
                                {m.title}
                              </span>
                            </button>

                            <span className="shrink-0 text-xs font-semibold text-slate-300">
                              {m.completed ? '100%' : '0%'}
                            </span>
                          </div>

                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-pink-500 transition-all duration-300"
                              style={{ width: m.completed ? '100%' : '0%' }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Create / Edit Goal Modal */}
      <GoalModal
        open={goalModalOpen}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        initialGoal={editingGoal}
        isSubmitting={
          createGoalMutation.isPending || updateGoalMutation.isPending
        }
        onSubmit={(payload) => {
          if (editingGoal) {
            updateGoalMutation.mutate({ id: editingGoal.id, payload });
          } else {
            createGoalMutation.mutate(payload);
          }
        }}
      />

      {/* Delete Goal Confirmation Modal */}
      <Modal
        open={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        title="Delete Goal"
        maxWidthClass="sm:max-w-sm"
      >
        <p className="text-sm text-slate-300">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-white">
            &ldquo;{deletingGoal?.title}&rdquo;
          </span>{' '}
          and all its milestones?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeletingGoal(null)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="bg-none bg-red-600 hover:bg-red-500"
            disabled={deleteGoalMutation.isPending}
            onClick={() => deletingGoal && deleteGoalMutation.mutate(deletingGoal.id)}
          >
            {deleteGoalMutation.isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

