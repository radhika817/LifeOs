import { z } from 'zod';

export const createMemorySchema = z.object({
  content: z.string().trim().min(1, 'Memory content is required').max(2000),
  kind: z.enum(['fact', 'preference', 'context']).optional().default('fact'),
  source_note_id: z.string().uuid().nullable().optional(),
});

