import { z } from 'zod';

const goalStatusEnum = z.enum(['active', 'completed', 'at_risk']);
const priorityEnum = z.enum(['low', 'medium', 'high', 'critical']);

export const createGoalSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(2000).nullable().optional(),
  category: z.string().trim().max(50).nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  status: goalStatusEnum.optional().default('active'),
  priority: priorityEnum.optional().default('medium'),
  progress: z.number().int().min(0).max(100).optional().default(0),
});

export const updateGoalSchema = createGoalSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided'
);

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1, 'Milestone title is required').max(200),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  completed: z.boolean().optional().default(false),
});

export const updateMilestoneSchema = createMilestoneSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided'
);

