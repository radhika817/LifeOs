import { Router } from 'express';
import { z } from 'zod';
import {
  processCarryOver,
  processMaintenance,
  processMorningBriefing,
  processReminders,
  processWeeklyReview,
  recordJobRun,
  runDispatcher,
} from '../jobs/handlers.js';
import { getJobsQueue } from '../jobs/queues.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const runNowSchema = z.object({
  job: z.enum([
    'morning-briefing',
    'carry-over',
    'reminders',
    'weekly-review',
    'maintenance',
    'dispatcher',
  ]),
  forceHabitReminder: z.boolean().optional(),
});

const router = Router();
router.use(requireAuth);

router.post(
  '/run-now',
  asyncHandler(async (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError('Not available in production', 403);
    }

    const { job, forceHabitReminder } = runNowSchema.parse(req.body);
    const now = new Date();
    const userId = req.user.id;

    let result;
    if (job === 'morning-briefing') {
      result = await recordJobRun(job, userId, () => processMorningBriefing(userId, now));
    } else if (job === 'carry-over') {
      result = await recordJobRun(job, userId, () => processCarryOver(userId, now));
    } else if (job === 'reminders') {
      result = await recordJobRun(job, userId, () =>
        processReminders(userId, now, { forceHabitReminder: Boolean(forceHabitReminder) })
      );
    } else if (job === 'weekly-review') {
      result = await recordJobRun(job, userId, () => processWeeklyReview(userId, now));
    } else if (job === 'maintenance') {
      result = await recordJobRun(job, null, () => processMaintenance());
    } else if (job === 'dispatcher') {
      result = await recordJobRun(job, null, () =>
        runDispatcher(now, {
          enqueueFn: (name, data, opts) => getJobsQueue().add(name, data, opts),
        })
      );
    }

    res.json({ ok: true, job, result });
  })
);

export default router;

