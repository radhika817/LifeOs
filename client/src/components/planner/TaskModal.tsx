import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Modal } from '../ui';
import type { ApiGoal, ApiTask } from '../../types/api';

const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(250),
  notes: z.string().max(5000).optional(),
  category: z.enum(['work', 'health', 'study', 'family', 'other']),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  due_date: z.string().optional(),
  start_time: z.string().optional(),
  end_time: z.string().optional(),
  goal_id: z.string().optional(),
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;

export interface TaskPayload {
  title: string;
  notes: string | null;
  category: 'work' | 'health' | 'study' | 'family' | 'other';
  priority: 'low' | 'medium' | 'high' | 'critical';
  due_date: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  goal_id: string | null;
}

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: TaskPayload) => void;
  isSubmitting?: boolean;
  initialTask?: ApiTask | null;
  defaultDate: string;
  goals: ApiGoal[];
}

function toTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function combineDateTime(dateStr: string | undefined, timeStr: string | undefined): string | null {
  if (!dateStr || !timeStr) return null;
  const local = new Date(`${dateStr}T${timeStr}:00`);
  return Number.isNaN(local.getTime()) ? null : local.toISOString();
}

export function TaskModal({
  open,
  onClose,
  onSubmit,
  isSubmitting = false,
  initialTask,
  defaultDate,
  goals,
}: TaskModalProps) {
  const isEditing = Boolean(initialTask);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      notes: '',
      category: 'work',
      priority: 'medium',
      due_date: defaultDate,
      start_time: '',
      end_time: '',
      goal_id: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (initialTask) {
      reset({
        title: initialTask.title,
        notes: initialTask.notes ?? '',
        category: initialTask.category,
        priority: initialTask.priority,
        due_date: initialTask.due_date ?? defaultDate,
        start_time: toTimeInput(initialTask.scheduled_start),
        end_time: toTimeInput(initialTask.scheduled_end),
        goal_id: initialTask.goal_id ?? '',
      });
    } else {
      reset({
        title: '',
        notes: '',
        category: 'work',
        priority: 'medium',
        due_date: defaultDate,
        start_time: '',
        end_time: '',
        goal_id: '',
      });
    }
  }, [open, initialTask, defaultDate, reset]);

  function handleFormSubmit(values: TaskFormValues) {
    const dueDate = values.due_date?.trim() || null;
    onSubmit({
      title: values.title.trim(),
      notes: values.notes?.trim() ? values.notes.trim() : null,
      category: values.category,
      priority: values.priority,
      due_date: dueDate,
      scheduled_start: combineDateTime(dueDate ?? defaultDate, values.start_time),
      scheduled_end: combineDateTime(dueDate ?? defaultDate, values.end_time),
      goal_id: values.goal_id || null,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Add Task'}
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="space-y-4">
        <div>
          <label htmlFor="task-title" className="block text-xs font-medium text-ink-muted">
            Title
          </label>
          <input
            id="task-title"
            type="text"
            placeholder="e.g. Review system architecture"
            {...register('title')}
            className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
          {errors.title && (
            <p className="mt-1 text-xs text-accent-coral">{errors.title.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="task-notes" className="block text-xs font-medium text-ink-muted">
            Notes
          </label>
          <textarea
            id="task-notes"
            rows={2}
            placeholder="Optional context or links..."
            {...register('notes')}
            className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="task-category" className="block text-xs font-medium text-ink-muted">
              Category
            </label>
            <select
              id="task-category"
              {...register('category')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            >
              <option value="work">Work</option>
              <option value="health">Health</option>
              <option value="study">Study</option>
              <option value="family">Family</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-priority" className="block text-xs font-medium text-ink-muted">
              Priority
            </label>
            <select
              id="task-priority"
              {...register('priority')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="task-due" className="block text-xs font-medium text-ink-muted">
              Due Date
            </label>
            <input
              id="task-due"
              type="date"
              {...register('due_date')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="task-start" className="block text-xs font-medium text-ink-muted">
              Start Time
            </label>
            <input
              id="task-start"
              type="time"
              {...register('start_time')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="task-end" className="block text-xs font-medium text-ink-muted">
              End Time
            </label>
            <input
              id="task-end"
              type="time"
              {...register('end_time')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-goal" className="block text-xs font-medium text-ink-muted">
            Linked Goal (optional)
          </label>
          <select
            id="task-goal"
            {...register('goal_id')}
            className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
          >
            <option value="">None</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting
              ? isEditing
                ? 'Saving...'
                : 'Creating...'
              : isEditing
              ? 'Save changes'
              : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

