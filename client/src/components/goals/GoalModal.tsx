import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, X } from 'lucide-react';
import { Button, Modal } from '../ui';
import type { ApiGoal } from '../../types/api';

const goalFormSchema = z.object({
  title: z.string().trim().min(1, 'Goal title is required').max(200),
  description: z.string().max(2000).optional(),
  category: z.string().trim().max(50).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  due_date: z.string().optional(),
});

type GoalFormValues = z.infer<typeof goalFormSchema>;

export interface GoalSubmitPayload {
  title: string;
  description: string | null;
  category: string | null;
  priority: 'low' | 'medium' | 'high' | 'critical';
  due_date: string | null;
  newMilestones: string[];
}

interface GoalModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: GoalSubmitPayload) => void;
  isSubmitting?: boolean;
  initialGoal?: ApiGoal | null;
}

export function GoalModal({
  open,
  onClose,
  onSubmit,
  isSubmitting = false,
  initialGoal,
}: GoalModalProps) {
  const isEditing = Boolean(initialGoal);
  const [milestoneInput, setMilestoneInput] = useState('');
  const [newMilestones, setNewMilestones] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'work',
      priority: 'medium',
      due_date: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setMilestoneInput('');
    setNewMilestones([]);
    if (initialGoal) {
      reset({
        title: initialGoal.title,
        description: initialGoal.description ?? '',
        category: initialGoal.category ?? 'work',
        priority: initialGoal.priority,
        due_date: initialGoal.due_date ?? '',
      });
    } else {
      reset({
        title: '',
        description: '',
        category: 'work',
        priority: 'medium',
        due_date: '',
      });
    }
  }, [open, initialGoal, reset]);

  function addInlineMilestone() {
    const trimmed = milestoneInput.trim();
    if (!trimmed) return;
    setNewMilestones((prev) => [...prev, trimmed]);
    setMilestoneInput('');
  }

  function handleFormSubmit(values: GoalFormValues) {
    onSubmit({
      title: values.title.trim(),
      description: values.description?.trim() ? values.description.trim() : null,
      category: values.category?.trim() ? values.category.trim() : null,
      priority: values.priority,
      due_date: values.due_date?.trim() ? values.due_date.trim() : null,
      newMilestones,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Goal' : 'Create Goal'}
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="space-y-4">
        <div>
          <label htmlFor="goal-title" className="block text-xs font-medium text-ink-muted">
            Objective Title
          </label>
          <input
            id="goal-title"
            type="text"
            placeholder="e.g. Launch LifeOS Beta"
            {...register('title')}
            className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
          {errors.title && (
            <p className="mt-1 text-xs text-accent-coral">{errors.title.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="goal-desc" className="block text-xs font-medium text-ink-muted">
            Description
          </label>
          <textarea
            id="goal-desc"
            rows={2}
            placeholder="What does success look like?"
            {...register('description')}
            className="mt-1.5 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="goal-category" className="block text-xs font-medium text-ink-muted">
              Category
            </label>
            <input
              id="goal-category"
              type="text"
              placeholder="work, study, health"
              {...register('category')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="goal-priority" className="block text-xs font-medium text-ink-muted">
              Priority
            </label>
            <select
              id="goal-priority"
              {...register('priority')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label htmlFor="goal-due" className="block text-xs font-medium text-ink-muted">
              Due Date
            </label>
            <input
              id="goal-due"
              type="date"
              {...register('due_date')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            />
          </div>
        </div>

        {/* Inline Milestones Adder */}
        <div>
          <label htmlFor="goal-milestone-input" className="block text-xs font-medium text-ink-muted">
            {isEditing ? 'Add New Milestones' : 'Milestones (Key Results)'}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="goal-milestone-input"
              type="text"
              value={milestoneInput}
              onChange={(e) => setMilestoneInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addInlineMilestone();
                }
              }}
              placeholder="Add a milestone..."
              className="h-9 flex-1 rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none"
            />
            <Button variant="ghost" size="sm" onClick={addInlineMilestone}>
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>

          {newMilestones.length > 0 && (
            <ul className="mt-2.5 space-y-1.5">
              {newMilestones.map((m, idx) => (
                <li
                  key={`${m}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs text-ink"
                >
                  <span className="truncate">{m}</span>
                  <button
                    type="button"
                    aria-label={`Remove milestone ${m}`}
                    onClick={() =>
                      setNewMilestones((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-ink-muted hover:text-accent-coral"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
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
              : 'Create goal'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

