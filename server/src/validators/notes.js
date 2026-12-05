import { z } from 'zod';

export const createNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(300),
  content: z.string().max(50000).optional().default(''),
  source_url: z.string().url('Invalid URL').nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  pinned: z.boolean().optional().default(false),
});

export const updateNoteSchema = createNoteSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  'At least one field must be provided'
);

export const fromUrlSchema = z.object({
  url: z.string().trim().url('Please enter a valid URL'),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default(['link']),
});

export const listNotesQuerySchema = z.object({
  tag: z.string().trim().optional(),
  q: z.string().trim().optional(),
  pinned: z.enum(['true', 'false']).optional(),
});

