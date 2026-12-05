import { useState } from 'react';
import { Archive, Award, Flame, Pencil, Trash2 } from 'lucide-react';
import { Button, Modal } from '../ui';
import { getHabitIcon } from './habitIcons';
import type { ApiHabit } from '../../types/api';

interface HabitDetailModalProps {
  habit: ApiHabit | null;
  onClose: () => void;
  onEdit: (habit: ApiHabit) => void;
  onArchive: (habit: ApiHabit) => void;
  onDelete: (habit: ApiHabit) => void;
  isDeleting?: boolean;
}

export function HabitDetailModal({
  habit,
  onClose,
  onEdit,
  onArchive,
  onDelete,
  isDeleting = false,
}: HabitDetailModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!habit) return null;

  const Icon = getHabitIcon(habit.icon);

  return (
    <Modal open={Boolean(habit)} onClose={onClose} title={habit.name}>
      <div className="space-y-5">
        {/* Top summary */}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-teal/15 text-accent-teal">
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                Frequency: <span className="text-slate-200">{habit.frequency}</span>
              </p>
              {habit.reminder_time && (
                <p className="text-xs text-slate-400">
                  Reminder: <span className="text-slate-200">{habit.reminder_time}</span>
                </p>
              )}
            </div>
          </div>

          <span className="font-display text-xl font-bold text-accent-mint">
            {habit.successRate}%
          </span>
        </div>

        {/* Streak stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Flame className="h-3.5 w-3.5 text-accent-coral" />
              Current Streak
            </div>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {habit.currentStreak}d
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Award className="h-3.5 w-3.5 text-accent-purple" />
              Longest Streak
            </div>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {habit.longestStreak}d
            </p>
          </div>
        </div>

        {/* 30-day calendar heatmap */}
        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Last 30 Days
            </h3>
            <span className="text-[11px] text-slate-400">
              {habit.logs30.filter((l) => l.completed).length}/30 days completed
            </span>
          </div>

          <div
            className="mt-2.5 grid grid-cols-10 gap-1.5"
            role="img"
            aria-label={`30-day heatmap for ${habit.name}`}
          >
            {habit.logs30.map((day) => (
              <div
                key={day.log_date}
                title={`${day.log_date}: ${day.completed ? 'Completed' : 'Missed'}`}
                className={`h-6 rounded-md border transition-colors ${
                  day.completed
                    ? 'border-accent-mint/40 bg-accent-mint/75'
                    : 'border-white/[0.06] bg-white/[0.04]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Actions */}
        {confirmDelete ? (
          <div className="rounded-xl border border-accent-coral/35 bg-accent-coral/10 p-3.5">
            <p className="text-xs text-slate-200">
              Permanently delete &ldquo;{habit.name}&rdquo; and all its logs?
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-none bg-red-600 hover:bg-red-500"
                disabled={isDeleting}
                onClick={() => onDelete(habit)}
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-4">
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(habit);
                }}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onArchive(habit)}
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
              </Button>
            </div>

            <Button
              variant="ghost"
              size="sm"
              className="text-accent-coral hover:bg-accent-coral/15 hover:text-accent-coral"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

