import { Router } from 'express';
import { z } from 'zod';
import { isValidTimeZone } from '../jobs/timezone.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  deleteAllAgentHistory,
  getUserSettings,
  updateUserSettings,
} from '../services/settingsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const updateSettingsSchema = z
  .object({
    timezone: z
      .string()
      .refine((tz) => isValidTimeZone(tz), 'Invalid IANA timezone')
      .optional(),
    working_hours_start: z.string().regex(timeRegex, 'Must be HH:MM').optional(),
    working_hours_end: z.string().regex(timeRegex, 'Must be HH:MM').optional(),
    briefing_enabled: z.boolean().optional(),
    briefing_time: z.string().regex(timeRegex, 'Must be HH:MM').optional(),
    weekly_review_enabled: z.boolean().optional(),
    weekly_review_day: z
      .enum(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'])
      .optional(),
    weekly_review_time: z.string().regex(timeRegex, 'Must be HH:MM').optional(),
    reminders_enabled: z.boolean().optional(),
    reminder_lead_minutes: z.number().int().min(1).max(120).optional(),
    carry_over_enabled: z.boolean().optional(),
    quiet_hours_start: z.string().regex(timeRegex, 'Must be HH:MM').nullable().optional(),
    quiet_hours_end: z.string().regex(timeRegex, 'Must be HH:MM').nullable().optional(),
    ai_use_notes_context: z.boolean().optional(),
    theme: z.enum(['light', 'dark', 'system']).optional(),
    mcp_enabled: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, 'At least one field is required');

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const settings = await getUserSettings(req.user.id);
    res.json({ settings });
  })
);

router.patch(
  '/',
  validate(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const settings = await updateUserSettings(req.user.id, req.body);
    res.json({ settings });
  })
);

router.delete(
  '/agent-history',
  asyncHandler(async (req, res) => {
    await deleteAllAgentHistory(req.user.id);
    res.status(204).send();
  })
);

export default router;

