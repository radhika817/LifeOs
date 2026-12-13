import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Modal } from '../ui';
import { HABIT_ICON_OPTIONS } from './habitIcons';
import type { ApiHabit } from '../../types/api';

const habitFormSchema = z.object({
  name: z.string().trim().min(1, 'Habit name is required').max(150),
  icon: z.string(),
  frequencyType: z.enum(['daily', 'custom']),
  target_per_week: z.number().int().min(1).max(7),
  reminder_time: z.string().optional(),
  stacked_after_habit_id: z.string().optional(),
});

type HabitFormValues = z.infer<typeof habitFormSchema>;

export interface HabitSubmitPayload {
  name: string;
  icon: string;
  frequency: string;
  target_per_week: number;
  reminder_time: string | null;
  stacked_after_habit_id: string | null;
}

interface HabitModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: HabitSubmitPayload) => void;
  isSubmitting?: boolean;
  initialHabit?: ApiHabit | null;
  allHabits: ApiHabit[];
}

export function HabitModal({
  open,
  onClose,
  onSubmit,
  isSubmitting = false,
  initialHabit,
  allHabits,
}: HabitModalProps) {
  const isEditing = Boolean(initialHabit);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<HabitFormValues>({
    resolver: zodResolver(habitFormSchema),
    defaultValues: {
      name: '',
      icon: 'flame',
      frequencyType: 'daily',
      target_per_week: 7,
      reminder_time: '',
      stacked_after_habit_id: '',
    },
  });

  const selectedIcon = watch('icon');
  const frequencyType = watch('frequencyType');

  useEffect(() => {
    if (!open) return;
    if (initialHabit) {
      const isDaily = initialHabit.target_per_week === 7;
      reset({
        name: initialHabit.name,
        icon: initialHabit.icon ?? 'flame',
        frequencyType: isDaily ? 'daily' : 'custom',
        target_per_week: initialHabit.target_per_week,
        reminder_time: initialHabit.reminder_time ?? '',
        stacked_after_habit_id: initialHabit.stacked_after_habit_id ?? '',
      });
    } else {
      reset({
        name: '',
        icon: 'flame',
        frequencyType: 'daily',
        target_per_week: 7,
        reminder_time: '',
        stacked_after_habit_id: '',
      });
    }
  }, [open, initialHabit, reset]);

  function handleFormSubmit(values: HabitFormValues) {
    const target = values.frequencyType === 'daily' ? 7 : values.target_per_week;
    onSubmit({
      name: values.name.trim(),
      icon: values.icon,
      frequency: values.frequencyType === 'daily' ? 'daily' : `${target}x/week`,
      target_per_week: target,
      reminder_time: values.reminder_time?.trim() || null,
      stacked_after_habit_id: values.stacked_after_habit_id || null,
    });
  }

  const stackableHabits = allHabits.filter((h) => h.id !== initialHabit?.id);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Habit' : 'New Habit'}
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} noValidate className="space-y-4">
        <div>
          <label htmlFor="habit-name" className="block text-xs font-medium text-ink-muted">
            Habit Name
          </label>
          <input
            id="habit-name"
            type="text"
            placeholder="e.g. Drink 2L of water"
            {...register('name')}
            className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent-blue/50 focus:outline-none focus:ring-2 focus:ring-accent-blue/25"
          />
          {errors.name && (
            <p className="mt-1 text-xs text-accent-coral">{errors.name.message}</p>
          )}
        </div>

        {/* Icon Picker Grid */}
        <div>
          <span className="block text-xs font-medium text-ink-muted">Icon</span>
          <div className="mt-1.5 grid grid-cols-6 gap-2">
            {HABIT_ICON_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = selectedIcon === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-label={`Select ${opt.label} icon`}
                  onClick={() => setValue('icon', opt.key)}
                  className={`flex h-10 items-center justify-center rounded-xl border transition-colors ${
                    active
                      ? 'border-accent-teal bg-accent-teal/15 text-accent-teal'
                      : 'border-border-subtle bg-surface-elevated text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Frequency */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="habit-freq" className="block text-xs font-medium text-ink-muted">
              Frequency
            </label>
            <select
              id="habit-freq"
              {...register('frequencyType')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            >
              <option value="daily">Daily (7x / week)</option>
              <option value="custom">Custom times per week</option>
            </select>
          </div>

          {frequencyType === 'custom' && (
            <div>
              <label htmlFor="habit-target" className="block text-xs font-medium text-ink-muted">
                Times per week
              </label>
              <input
                id="habit-target"
                type="number"
                min={1}
                max={7}
                {...register('target_per_week', { valueAsNumber: true })}
                className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="habit-reminder" className="block text-xs font-medium text-ink-muted">
              Reminder Time (optional)
            </label>
            <input
              id="habit-reminder"
              type="time"
              {...register('reminder_time')}
              className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
            />
          </div>
        </div>

        {/* Habit Stacking */}
        <div>
          <label htmlFor="habit-stack" className="block text-xs font-medium text-ink-muted">
            Stack after another habit (optional)
          </label>
          <select
            id="habit-stack"
            {...register('stacked_after_habit_id')}
            className="mt-1.5 h-10 w-full rounded-xl border border-border-subtle bg-surface-elevated px-3 text-sm text-ink focus:border-accent-blue/50 focus:outline-none"
          >
            <option value="">None (standalone habit)</option>
            {stackableHabits.map((h) => (
              <option key={h.id} value={h.id}>
                After: {h.name}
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
              : 'Create habit'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

