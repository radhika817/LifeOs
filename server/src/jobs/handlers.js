import { query } from '../db/pool.js';
import { getMorningBriefing } from '../services/agentService.js';
import { getAnalytics } from '../services/analyticsService.js';
import { generateEmbeddings, toPgVector } from '../services/embeddingService.js';
import { createNotificationIdempotent } from '../services/notificationService.js';
import { getUserSettings } from '../services/settingsService.js';
import {
  getLocalTimeParts,
  getYesterdayDateStr,
  isWithinQuietHours,
} from './timezone.js';

export function logJob(level, event, meta = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...meta,
  };
  if (level === 'error') {
    console.error(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

export async function recordJobRun(jobName, userId, fn) {
  const {
    rows: [run],
  } = await query(
    `INSERT INTO job_runs (job_name, user_id, status) VALUES ($1, $2, 'running') RETURNING id`,
    [jobName, userId ?? null]
  );

  logJob('info', 'job_start', { jobName, userId: userId ?? null, runId: run.id });

  try {
    const result = await fn();
    await query(
      `UPDATE job_runs SET status = 'completed', finished_at = NOW() WHERE id = $1`,
      [run.id]
    );
    logJob('info', 'job_success', { jobName, userId: userId ?? null, runId: run.id });
    return result;
  } catch (err) {
    await query(
      `UPDATE job_runs SET status = 'failed', finished_at = NOW(), error = $2 WHERE id = $1`,
      [run.id, err?.message || String(err)]
    );
    logJob('error', 'job_error', {
      jobName,
      userId: userId ?? null,
      runId: run.id,
      error: err?.message || String(err),
    });
    throw err;
  }
}

/**
 * Dispatcher: runs every minute, checks each user's local time & quiet hours,
 * and enqueues idempotent per-user jobs.
 */
export async function runDispatcher(now = new Date(), deps = {}) {
  const queryFn = deps.queryFn ?? query;
  const enqueueFn = deps.enqueueFn;
  if (!enqueueFn) throw new Error('enqueueFn is required');

  const { rows: users } = await queryFn(
    `SELECT u.id AS user_id, s.*
     FROM users u
     JOIN user_settings s ON s.user_id = u.id`
  );

  const enqueued = [];

  for (const row of users) {
    const local = getLocalTimeParts(now, row.timezone || 'Asia/Kolkata');
    const quiet = isWithinQuietHours(
      local.timeHHMM,
      row.quiet_hours_start,
      row.quiet_hours_end
    );

    if (quiet) continue;

    // 1. Morning briefing at configured briefing_time
    if (row.briefing_enabled && local.timeHHMM === row.briefing_time) {
      const jobId = `briefing-${row.user_id}-${local.dateStr}`;
      await enqueueFn('morning-briefing', { userId: row.user_id, dateStr: local.dateStr }, { jobId });
      enqueued.push({ job: 'morning-briefing', userId: row.user_id, jobId });
    }

    // 2. Carry-over at 00:05 local time
    if (row.carry_over_enabled && local.timeHHMM === '00:05') {
      const jobId = `carry-over-${row.user_id}-${local.dateStr}`;
      await enqueueFn('carry-over', { userId: row.user_id, dateStr: local.dateStr }, { jobId });
      enqueued.push({ job: 'carry-over', userId: row.user_id, jobId });
    }

    // 3. Weekly review on configured weekday + time
    if (
      row.weekly_review_enabled &&
      local.weekday.toLowerCase() === String(row.weekly_review_day || 'Sunday').toLowerCase() &&
      local.timeHHMM === row.weekly_review_time
    ) {
      const jobId = `weekly-review-${row.user_id}-${local.dateStr}`;
      await enqueueFn('weekly-review', { userId: row.user_id, dateStr: local.dateStr }, { jobId });
      enqueued.push({ job: 'weekly-review', userId: row.user_id, jobId });
    }

    // 4. Reminders every minute (when enabled)
    if (row.reminders_enabled) {
      const minuteKey = `${local.dateStr}-${local.timeHHMM.replace(':', '')}`;
      const jobId = `reminders-${row.user_id}-${minuteKey}`;
      await enqueueFn('reminders', { userId: row.user_id, dateStr: local.dateStr, timeHHMM: local.timeHHMM }, { jobId });
      enqueued.push({ job: 'reminders', userId: row.user_id, jobId });
    }
  }

  return enqueued;
}

export async function processMorningBriefing(userId, now = new Date(), deps = {}) {
  const settings = await (deps.getSettingsFn ?? getUserSettings)(userId);
  const local = getLocalTimeParts(now, settings.timezone || 'Asia/Kolkata');

  const briefing = await (deps.getBriefingFn ?? getMorningBriefing)(userId, false);
  const summaryText =
    briefing.bullets?.map((b) => `• ${b.text}`).join(' ') ||
    'Your morning briefing is ready.';

  const notification = await (deps.createNotifFn ?? createNotificationIdempotent)({
    userId,
    type: 'briefing',
    title: 'Good morning — your daily briefing is ready',
    body: summaryText.slice(0, 300),
    link: '/',
    dedupeKey: `briefing-${local.dateStr}`,
  });

  return { briefing, notification };
}

export async function processCarryOver(userId, now = new Date(), deps = {}) {
  const queryFn = deps.queryFn ?? query;
  const settings = await (deps.getSettingsFn ?? getUserSettings)(userId);
  if (!settings.carry_over_enabled) {
    return { skipped: true, reason: 'carry_over_disabled' };
  }

  const local = getLocalTimeParts(now, settings.timezone || 'Asia/Kolkata');
  const yesterdayStr = getYesterdayDateStr(local.dateStr);

  // Check if a pending carry-over action already exists for today
  const existing = await queryFn(
    `SELECT id FROM agent_actions
     WHERE user_id = $1
       AND action_type = 'reschedule_tasks'
       AND status = 'pending'
       AND conversation_id = $2`,
    [userId, `carry-over-${local.dateStr}`]
  );

  if (existing.rows.length > 0) {
    return { skipped: true, reason: 'pending_carry_over_exists' };
  }

  const { rows: unfinished } = await queryFn(
    `SELECT id, title
     FROM tasks
     WHERE user_id = $1
       AND due_date = $2::date
       AND status != 'done'`,
    [userId, yesterdayStr]
  );

  if (unfinished.length === 0) {
    return { skipped: true, reason: 'no_unfinished_tasks' };
  }

  const summary = `Reschedule ${unfinished.length} unfinished task${
    unfinished.length === 1 ? '' : 's'
  } from yesterday to today?`;

  const payload = {
    items: unfinished.map((t) => ({
      task_id: t.id,
      due_date: local.dateStr,
    })),
  };

  // Safety rule: ONLY create a pending agent_actions proposal; NEVER modify tasks directly
  const {
    rows: [action],
  } = await queryFn(
    `INSERT INTO agent_actions (user_id, agent_name, action_type, summary, conversation_id, payload, status)
     VALUES ($1, 'planner', 'reschedule_tasks', $2, $3, $4::jsonb, 'pending')
     RETURNING id, summary, status`,
    [userId, summary, `carry-over-${local.dateStr}`, JSON.stringify(payload)]
  );

  const notification = await (deps.createNotifFn ?? createNotificationIdempotent)({
    userId,
    type: 'carry_over',
    title: summary,
    body: unfinished.map((t) => t.title).slice(0, 3).join(', '),
    link: '/ai-assistant',
    dedupeKey: `carry-over-${local.dateStr}`,
  });

  return { action, notification };
}

export async function processReminders(userId, now = new Date(), deps = {}) {
  const queryFn = deps.queryFn ?? query;
  const settings = await (deps.getSettingsFn ?? getUserSettings)(userId);
  if (!settings.reminders_enabled) {
    return { skipped: true, reason: 'reminders_disabled' };
  }

  const local = getLocalTimeParts(now, settings.timezone || 'Asia/Kolkata');
  if (isWithinQuietHours(local.timeHHMM, settings.quiet_hours_start, settings.quiet_hours_end)) {
    return { skipped: true, reason: 'quiet_hours' };
  }

  const leadMinutes = Number(settings.reminder_lead_minutes) || 15;
  const created = [];

  // 1. Upcoming scheduled tasks within reminder_lead_minutes
  const { rows: upcomingTasks } = await queryFn(
    `SELECT id, title, scheduled_start
     FROM tasks
     WHERE user_id = $1
       AND status != 'done'
       AND scheduled_start IS NOT NULL
       AND scheduled_start >= $2::timestamptz
       AND scheduled_start <= ($2::timestamptz + ($3::int * INTERVAL '1 minute'))`,
    [userId, now.toISOString(), leadMinutes]
  );

  for (const t of upcomingTasks) {
    const startIso = new Date(t.scheduled_start).toISOString();
    const n = await (deps.createNotifFn ?? createNotificationIdempotent)({
      userId,
      type: 'reminder',
      title: `Upcoming task: ${t.title}`,
      body: `Scheduled to start within ${leadMinutes} minutes.`,
      link: '/planner',
      dedupeKey: `task-${t.id}-${startIso}`,
    });
    if (n) created.push(n);
  }

  // 2. Evening habit reminder at 20:00 local time (or when manually triggered)
  if (local.timeHHMM === '20:00' || deps.forceHabitReminder) {
    const { rows: unloggedHabits } = await queryFn(
      `SELECT h.id, h.name
       FROM habits h
       LEFT JOIN habit_logs l
         ON l.habit_id = h.id AND l.log_date = $2::date
       WHERE h.user_id = $1
         AND h.archived = FALSE
         AND COALESCE(l.completed, FALSE) = FALSE`,
      [userId, local.dateStr]
    );

    if (unloggedHabits.length > 0) {
      const n = await (deps.createNotifFn ?? createNotificationIdempotent)({
        userId,
        type: 'reminder',
        title: `${unloggedHabits.length} habit${unloggedHabits.length === 1 ? '' : 's'} left today`,
        body: unloggedHabits.map((h) => h.name).slice(0, 3).join(', '),
        link: '/habits',
        dedupeKey: `habit-evening-${local.dateStr}`,
      });
      if (n) created.push(n);
    }
  }

  return { created };
}

export async function processWeeklyReview(userId, now = new Date(), deps = {}) {
  const settings = await (deps.getSettingsFn ?? getUserSettings)(userId);
  const local = getLocalTimeParts(now, settings.timezone || 'Asia/Kolkata');

  const analytics = await (deps.getAnalyticsFn ?? getAnalytics)(userId, 'week');
  const body = `Consistency ${analytics.habits.consistencyScore}/100 (${analytics.habits.label}). Tasks: ${analytics.tasks.completedTasks}/${analytics.tasks.totalTasks} done (${analytics.tasks.completionRate}%).`;

  await query(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'assistant', $2)`,
    [userId, `Weekly Review (${local.dateStr}): ${body}`]
  );

  const notification = await (deps.createNotifFn ?? createNotificationIdempotent)({
    userId,
    type: 'weekly_review',
    title: 'Your weekly review is ready',
    body,
    link: '/analytics',
    dedupeKey: `weekly-review-${local.dateStr}`,
  });

  return { analytics, notification };
}

export async function processMaintenance() {
  // 1. Expire pending agent_actions older than 7 days
  const expiredRes = await query(
    `UPDATE agent_actions
     SET status = 'expired', updated_at = NOW()
     WHERE status = 'pending' AND created_at < NOW() - INTERVAL '7 days'`
  );

  // 2. Delete notifications older than 60 days
  const deletedNotifs = await query(
    `DELETE FROM notifications WHERE created_at < NOW() - INTERVAL '60 days'`
  );

  // 3. Retry embeddings for notes/memories missing embeddings (batch of 10)
  let embeddedNotes = 0;
  const { rows: notes } = await query(
    `SELECT id, title, content FROM notes WHERE embedding IS NULL LIMIT 10`
  );
  if (notes.length > 0) {
    const vecs = await generateEmbeddings(
      notes.map((n) => `${n.title}\n\n${n.content || ''}`.trim())
    );
    if (vecs) {
      for (let i = 0; i < notes.length; i++) {
        await query(`UPDATE notes SET embedding = $1::vector WHERE id = $2`, [
          toPgVector(vecs[i]),
          notes[i].id,
        ]);
        embeddedNotes++;
      }
    }
  }

  return {
    expiredActions: expiredRes.rowCount,
    deletedNotifications: deletedNotifs.rowCount,
    embeddedNotes,
  };
}

