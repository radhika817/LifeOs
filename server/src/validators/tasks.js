import { z } from 'zod';

const categoryEnum = z.enum(['work', 'health', 'study', 'family', 'other']);
const priorityEnum = z.enum(['low', 'medium', 'high', 'critical']);
const statusEnum = z.enum(['todo', 'in_progress', 'done']);

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(250),
  notes: z.string().max(5000).nullable().optional(),
  category: categoryEnum.optional().default('other'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'due_date must be YYYY-MM-DD').nullable().optional(),
  scheduled_start: z.string().datetime().nullable().optional(),
  scheduled_end: z.string().datetime().nullable().optional(),
  priority: priorityEnum.optional().default('medium'),
  status: statusEnum.optional().default('todo'),
  goal_id: z.string().uuid().nullable().optional(),
});

export const updateTaskSchema = createTaskSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided'
);

export const listTasksQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: statusEnum.optional(),
  category: categoryEnum.optional(),
});

