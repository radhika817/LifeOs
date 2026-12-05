import { z } from 'zod';

export const createHabitSchema = z.object({
  name: z.string().trim().min(1, 'Habit name is required').max(150),
  icon: z.string().trim().max(50).nullable().optional(),
  frequency: z.string().trim().max(30).optional().default('daily'),
  target_per_week: z.number().int().min(1).max(7).optional().default(7),
  archived: z.boolean().optional().default(false),
  stacked_after_habit_id: z.string().uuid().nullable().optional(),
  reminder_time: z.string().trim().max(20).nullable().optional(),
});

export const updateHabitSchema = createHabitSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided'
);

export const logHabitSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'log_date must be YYYY-MM-DD').optional(),
  completed: z.boolean().optional().default(true),
});
