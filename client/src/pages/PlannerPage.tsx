import { useState, type KeyboardEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  LayoutList,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button, Card, IconButton, Modal } from '../components/ui';
import { PlannerTimelineView } from '../components/planner/PlannerTimelineView';
import { TaskModal, type TaskPayload } from '../components/planner/TaskModal';
import { useToast } from '../context/ToastContext';
import { apiFetch } from '../lib/api';
import type { ApiGoal, ApiTask, PriorityApi, TaskCategoryApi } from '../types/api';

type CategoryFilter = 'all' | 'work' | 'health' | 'study' | 'family';
type ViewMode = 'list' | 'timeline';

function getLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

const priorityDotClasses: Record<PriorityApi, string> = {
  critical: 'bg-red-500',
  high: 'bg-amber-400',
  medium: 'bg-accent-blue',
  low: 'bg-slate-500',
};

const darkCategoryClasses: Record<TaskCategoryApi, string> = {
  work: 'bg-accent-blue/15 text-accent-blue border-accent-blue/25',
  health: 'bg-accent-mint/15 text-accent-mint border-accent-mint/25',
  study: 'bg-accent-purple/15 text-accent-purple border-accent-purple/25',
  family: 'bg-accent-coral/15 text-accent-coral border-accent-coral/25',
  other: 'bg-white/10 text-slate-300 border-white/15',
};

interface TaskGroupCardProps {
  title: string;
  tasks: ApiTask[];
  variant?: 'today' | 'dark';
  onToggle: (id: string) => void;
  onEdit: (task: ApiTask) => void;
  onRequestDelete: (task: ApiTask) => void;
  quickAddTitle?: string;
  onQuickAddChange?: (val: string) => void;
  onQuickAddSubmit?: () => void;
}

function TaskGroupCard({
  title,
  tasks,
  variant = 'dark',
  onToggle,
  onEdit,
  onRequestDelete,
  quickAddTitle,
  onQuickAddChange,
  onQuickAddSubmit,
}: TaskGroupCardProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const isToday = variant === 'today';
  const completedCount = tasks.filter((t) => t.status === 'done').length;

  function handleQuickKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && onQuickAddSubmit) {
      e.preventDefault();
      onQuickAddSubmit();
    }
  }

  return (
    <Card
      padding="lg"
      className={
        isToday
          ? 'border-transparent bg-[#E89B8B] text-[#1A1412]'
          : 'border-white/[0.08] bg-surface'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          className={`font-display text-lg font-bold ${
            isToday ? 'text-[#1A1412]' : 'text-white'
          }`}
        >
          {title}
        </h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isToday
              ? 'bg-white/30 text-[#1A1412]'
              : 'border border-white/[0.08] bg-white/[0.05] text-slate-300'
          }`}
        >
          {completedCount}/{tasks.length}
        </span>
      </div>

      {/* Quick-add input on Today card */}
      {isToday && onQuickAddChange && onQuickAddSubmit && (
        <div className="mt-3">
          <input
            type="text"
            value={quickAddTitle ?? ''}
            onChange={(e) => onQuickAddChange(e.target.value)}
            onKeyDown={handleQuickKeyDown}
            placeholder="+ Quick add a task for today and press Enter..."
            aria-label="Quick add task for today"
            className="h-9 w-full rounded-xl border border-[#1A1412]/15 bg-white/35 px-3.5 text-xs font-medium text-[#1A1412] placeholder:text-[#1A1412]/60 focus:border-[#1A1412]/40 focus:outline-none"
          />
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="mt-5 flex flex-col items-center py-6 text-center">
          <Inbox
            className={`h-7 w-7 ${
              isToday ? 'text-[#1A1412]/50' : 'text-slate-500'
            }`}
          />
          <p
            className={`mt-2 text-xs ${
              isToday ? 'text-[#1A1412]/70' : 'text-slate-400'
            }`}
          >
            No tasks in {title.toLowerCase()}.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {tasks.map((task) => {
            const done = task.status === 'done';
            const timeLabel = task.scheduled_start
              ? new Date(task.scheduled_start).toLocaleTimeString([], {
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : null;

            return (
              <li key={task.id} className="relative">
                <div
                  className={`flex items-center justify-between gap-2 rounded-full px-3.5 py-2 transition-colors ${
                    isToday
                      ? done
                        ? 'bg-transparent'
                        : 'bg-white/25 hover:bg-white/35'
                      : 'bg-white/[0.04] hover:bg-white/[0.07]'
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`Mark "${task.title}" as ${
                      done ? 'incomplete' : 'complete'
                    }`}
                    onClick={() => onToggle(task.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isToday
                          ? done
                            ? 'border-[#1A1412] bg-[#1A1412] text-[#E89B8B]'
                            : 'border-[#1A1412]/55'
                          : done
                          ? 'border-accent-teal bg-accent-teal text-canvas'
                          : 'border-white/30'
                      }`}
                    >
                      {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </span>

                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        priorityDotClasses[task.priority]
                      }`}
                      title={`Priority: ${task.priority}`}
                    />

                    <span
                      className={`truncate text-xs font-medium sm:text-sm ${
                        isToday
                          ? done
                            ? 'text-[#1A1412]/60 line-through'
                            : 'text-[#1A1412]'
                          : done
                          ? 'text-slate-500 line-through'
                          : 'text-slate-200'
                      }`}
                    >
                      {task.title}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    {timeLabel && (
                      <span
                        className={`hidden items-center gap-1 text-[11px] sm:inline-flex ${
                          isToday ? 'text-[#1A1412]/75' : 'text-slate-400'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {timeLabel}
                      </span>
                    )}

                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                        isToday
                          ? 'border-[#1A1412]/15 bg-white/30 text-[#1A1412]'
                          : darkCategoryClasses[task.category]
                      }`}
                    >
                      {task.category}
                    </span>

                    <button
                      type="button"
                      aria-label={`Task actions for ${task.title}`}
                      onClick={() =>
                        setOpenMenuId((prev) => (prev === task.id ? null : task.id))
                      }
                      className={`rounded-full p-1 transition-colors ${
                        isToday
                          ? 'text-[#1A1412]/70 hover:bg-black/10'
                          : 'text-slate-400 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {openMenuId === task.id && (
                  <div
                    role="menu"
                    className="absolute right-2 top-10 z-20 w-36 rounded-xl border border-white/[0.1] bg-surface-elevated p-1 shadow-card"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onEdit(task);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs text-slate-200 hover:bg-white/[0.08]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onRequestDelete(task);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-xs text-accent-coral hover:bg-accent-coral/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export function PlannerPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const todayStr = getLocalDateStr(0);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [quickAddTitle, setQuickAddTitle] = useState('');

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ApiTask | null>(null);
  const [deletingTask, setDeletingTask] = useState<ApiTask | null>(null);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['tasks'],
    queryFn: async () => {
      const res = await apiFetch<{ tasks: ApiTask[] }>('/api/tasks');
      return res.tasks;
    },
  });

  const { data: goals = [] } = useQuery({
    queryKey: ['goals'],
    queryFn: async () => {
      const res = await apiFetch<{ goals: ApiGoal[] }>('/api/goals');
      return res.goals;
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ task: ApiTask }>(`/api/tasks/${id}/toggle`, { method: 'PATCH' }),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['tasks']);
      if (prev) {
        queryClient.setQueryData<ApiTask[]>(
          ['tasks'],
          prev.map((t) =>
            t.id === id
              ? { ...t, status: t.status === 'done' ? 'todo' : 'done' }
              : t
          )
        );
      }
      return { prev };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['tasks'], ctx.prev);
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload: TaskPayload) =>
      apiFetch<{ task: ApiTask }>('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['tasks']);
      if (prev) {
        const optimistic: ApiTask = {
          id: `temp-${Date.now()}`,
          user_id: '',
          title: payload.title,
          notes: payload.notes,
          category: payload.category,
          due_date: payload.due_date,
          scheduled_start: payload.scheduled_start,
          scheduled_end: payload.scheduled_end,
          priority: payload.priority,
          status: 'todo',
          goal_id: payload.goal_id,
          completed_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        queryClient.setQueryData<ApiTask[]>(['tasks'], [...prev, optimistic]);
      }
      return { prev };
    },
    onSuccess: () => {
      setTaskModalOpen(false);
      setQuickAddTitle('');
      showToast('Task created', 'success');
    },
    onError: (err, _payload, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['tasks'], ctx.prev);
      showToast(err instanceof Error ? err.message : 'Failed to create task', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TaskPayload }) =>
      apiFetch<{ task: ApiTask }>(`/api/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setTaskModalOpen(false);
      setEditingTask(null);
      showToast('Task updated', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/tasks/${id}`, { method: 'DELETE' }),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['tasks']);
      if (prev) {
        queryClient.setQueryData<ApiTask[]>(
          ['tasks'],
          prev.filter((t) => t.id !== id)
        );
      }
      return { prev };
    },
    onSuccess: () => {
      setDeletingTask(null);
      showToast('Task deleted', 'success');
    },
    onError: (err, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['tasks'], ctx.prev);
      showToast(err instanceof Error ? err.message : 'Failed to delete task', 'error');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const categoryCounts: Record<CategoryFilter, number> = {
    all: tasks.length,
    work: tasks.filter((t) => t.category === 'work').length,
    health: tasks.filter((t) => t.category === 'health').length,
    study: tasks.filter((t) => t.category === 'study').length,
    family: tasks.filter((t) => t.category === 'family').length,
  };

  const filteredTasks =
    categoryFilter === 'all'
      ? tasks
      : tasks.filter((t) => t.category === categoryFilter);

  const tomorrowOfSelected = addDays(selectedDate, 1);

  const overdueTasks = filteredTasks.filter(
    (t) => t.due_date && t.due_date < selectedDate && t.status !== 'done'
  );
  const todayTasks = filteredTasks.filter((t) => t.due_date === selectedDate);
  const tomorrowTasks = filteredTasks.filter(
    (t) => t.due_date === tomorrowOfSelected
  );
  const upcomingTasks = filteredTasks.filter(
    (t) => !t.due_date || t.due_date > tomorrowOfSelected
  );

  function handleQuickAdd() {
    const trimmed = quickAddTitle.trim();
    if (!trimmed) return;
    createMutation.mutate({
      title: trimmed,
      notes: null,
      category: categoryFilter === 'all' ? 'work' : categoryFilter,
      priority: 'medium',
      due_date: selectedDate,
      scheduled_start: null,
      scheduled_end: null,
      goal_id: null,
    });
  }

  const filterPills: { key: CategoryFilter; label: string }[] = [
    { key: 'all', label: `All (${categoryCounts.all})` },
    { key: 'work', label: `Work (${categoryCounts.work})` },
    { key: 'health', label: `Health (${categoryCounts.health})` },
    { key: 'study', label: `Study (${categoryCounts.study})` },
    { key: 'family', label: `Family (${categoryCounts.family})` },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Planner
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Organize your tasks, time blocks, and priorities
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Navigator */}
          <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-surface p-1">
            <IconButton
              label="Previous day"
              onClick={() => setSelectedDate((d) => addDays(d, -1))}
              className="h-8 w-8 border-0 bg-transparent"
            >
              <ChevronLeft className="h-4 w-4" />
            </IconButton>
            <button
              type="button"
              onClick={() => setSelectedDate(todayStr)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/[0.06]"
            >
              Today
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              aria-label="Select date"
              className="h-8 rounded-lg bg-transparent px-2 text-xs text-slate-200 focus:outline-none"
            />
            <IconButton
              label="Next day"
              onClick={() => setSelectedDate((d) => addDays(d, 1))}
              className="h-8 w-8 border-0 bg-transparent"
            >
              <ChevronRight className="h-4 w-4" />
            </IconButton>
          </div>

          {/* View Toggle */}
          <div className="flex items-center rounded-xl border border-white/[0.08] bg-surface p-1">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'list'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Timeline
            </button>
          </div>

          <Button
            variant="primary"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add task
          </Button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {filterPills.map((pill) => {
          const active = categoryFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              onClick={() => setCategoryFilter(pill.key)}
              className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'border-white bg-white/[0.08] text-white'
                  : 'border-white/[0.12] bg-transparent text-slate-400 hover:border-white/30 hover:text-slate-200'
              }`}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
          <div className="h-72 animate-pulse rounded-2xl border border-white/[0.08] bg-surface" />
        </div>
      ) : viewMode === 'timeline' ? (
        <PlannerTimelineView
          selectedDate={selectedDate}
          tasks={filteredTasks}
          onToggleTask={(id) => toggleMutation.mutate(id)}
          onEditTask={(task) => {
            setEditingTask(task);
            setTaskModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <TaskGroupCard
            title={selectedDate === todayStr ? 'Today' : selectedDate}
            variant="today"
            tasks={todayTasks}
            onToggle={(id) => toggleMutation.mutate(id)}
            onEdit={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onRequestDelete={setDeletingTask}
            quickAddTitle={quickAddTitle}
            onQuickAddChange={setQuickAddTitle}
            onQuickAddSubmit={handleQuickAdd}
          />

          <TaskGroupCard
            title="Tomorrow"
            tasks={tomorrowTasks}
            onToggle={(id) => toggleMutation.mutate(id)}
            onEdit={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onRequestDelete={setDeletingTask}
          />

          <TaskGroupCard
            title="Upcoming"
            tasks={upcomingTasks}
            onToggle={(id) => toggleMutation.mutate(id)}
            onEdit={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onRequestDelete={setDeletingTask}
          />

          <TaskGroupCard
            title="Overdue"
            tasks={overdueTasks}
            onToggle={(id) => toggleMutation.mutate(id)}
            onEdit={(task) => {
              setEditingTask(task);
              setTaskModalOpen(true);
            }}
            onRequestDelete={setDeletingTask}
          />
        </div>
      )}

      {/* Add / Edit Task Modal */}
      <TaskModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        initialTask={editingTask}
        defaultDate={selectedDate}
        goals={goals}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onSubmit={(payload) => {
          if (editingTask) {
            updateMutation.mutate({ id: editingTask.id, payload });
          } else {
            createMutation.mutate(payload);
          }
        }}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        title="Delete Task"
        maxWidthClass="sm:max-w-sm"
      >
        <p className="text-sm text-slate-300">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-white">
            &ldquo;{deletingTask?.title}&rdquo;
          </span>
          ? This action cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeletingTask(null)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            className="bg-none bg-red-600 hover:bg-red-500"
            disabled={deleteMutation.isPending}
            onClick={() => deletingTask && deleteMutation.mutate(deletingTask.id)}
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

