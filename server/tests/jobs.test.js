import test from 'node:test';
import assert from 'node:assert/strict';
import {
  processCarryOver,
  processMorningBriefing,
  runDispatcher,
} from '../src/jobs/handlers.js';
import { getLocalTimeParts, isWithinQuietHours } from '../src/jobs/timezone.js';
import { createNotificationIdempotent } from '../src/services/notificationService.js';

test('getLocalTimeParts handles Asia/Kolkata and America/New_York across a day boundary', () => {
  // 2026-12-06T19:30:00Z = 2026-12-07 01:00 in Asia/Kolkata (+05:30), 2026-12-06 14:30 in America/New_York (-05:00)
  const utcDate = new Date('2026-12-06T19:30:00Z');

  const ist = getLocalTimeParts(utcDate, 'Asia/Kolkata');
  assert.equal(ist.dateStr, '2026-12-07');
  assert.equal(ist.timeHHMM, '01:00');
  assert.equal(ist.weekday, 'Monday');

  const ny = getLocalTimeParts(utcDate, 'America/New_York');
  assert.equal(ny.dateStr, '2026-12-06');
  assert.equal(ny.timeHHMM, '14:30');
  assert.equal(ny.weekday, 'Sunday');
});

test('isWithinQuietHours suppresses notifications during overnight quiet hours', () => {
  assert.equal(isWithinQuietHours('23:15', '22:30', '07:00'), true);
  assert.equal(isWithinQuietHours('06:45', '22:30', '07:00'), true);
  assert.equal(isWithinQuietHours('08:00', '22:30', '07:00'), false);
  assert.equal(isWithinQuietHours('14:00', '22:30', '07:00'), false);
});

test('dispatcher suppresses jobs during quiet hours and enqueues at matching local time', async () => {
  // 2026-12-06T02:30:00Z = 08:00 in Asia/Kolkata
  const now = new Date('2026-12-06T02:30:00Z');
  const enqueued = [];

  await runDispatcher(now, {
    queryFn: async () => ({
      rows: [
        {
          user_id: 'u-ist',
          timezone: 'Asia/Kolkata',
          briefing_enabled: true,
          briefing_time: '08:00',
          carry_over_enabled: true,
          weekly_review_enabled: false,
          reminders_enabled: false,
          quiet_hours_start: '22:30',
          quiet_hours_end: '07:00',
        },
        {
          user_id: 'u-quiet',
          timezone: 'America/New_York', // 21:30? wait: 02:30Z = 21:30 NY, let's test quiet hours 21:00-07:00
          briefing_enabled: true,
          briefing_time: '21:30',
          carry_over_enabled: false,
          weekly_review_enabled: false,
          reminders_enabled: true,
          quiet_hours_start: '21:00',
          quiet_hours_end: '07:00',
        },
      ],
    }),
    enqueueFn: async (name, data, opts) => {
      enqueued.push({ name, data, opts });
    },
  });

  assert.equal(enqueued.length, 1);
  assert.equal(enqueued[0].name, 'morning-briefing');
  assert.equal(enqueued[0].data.userId, 'u-ist');
  assert.equal(enqueued[0].opts.jobId, 'briefing-u-ist-2026-12-06');
});

test('createNotificationIdempotent deduplicates identical (user_id, dedupe_key)', async () => {
  const seen = new Set();
  const mockQuery = async (_sql, params) => {
    const key = `${params[0]}:${params[5]}`;
    if (seen.has(key)) return { rows: [] }; // ON CONFLICT DO NOTHING
    seen.add(key);
    return { rows: [{ id: 'notif-1', dedupe_key: params[5] }] };
  };

  const first = await createNotificationIdempotent(
    { userId: 'u1', type: 'briefing', title: 'Morning', dedupeKey: 'briefing-2026-12-06' },
    mockQuery
  );
  const second = await createNotificationIdempotent(
    { userId: 'u1', type: 'briefing', title: 'Morning', dedupeKey: 'briefing-2026-12-06' },
    mockQuery
  );

  assert.ok(first);
  assert.equal(second, null);
  assert.equal(seen.size, 1);
});

test('processCarryOver creates a pending proposal and NEVER modifies tasks directly', async () => {
  const queries = [];
  const mockQuery = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('FROM agent_actions')) return { rows: [] };
    if (sql.includes('FROM tasks')) {
      return {
        rows: [
          { id: 't1', title: 'Unfinished A' },
          { id: 't2', title: 'Unfinished B' },
        ],
      };
    }
    if (sql.includes('INSERT INTO agent_actions')) {
      return { rows: [{ id: 'act-carry-1', summary: params[1], status: 'pending' }] };
    }
    return { rows: [] };
  };

  const res = await processCarryOver('u1', new Date('2026-12-06T00:05:00+05:30'), {
    queryFn: mockQuery,
    getSettingsFn: async () => ({ timezone: 'Asia/Kolkata', carry_over_enabled: true }),
    createNotifFn: async (n) => ({ id: 'notif-c1', ...n }),
  });

  assert.equal(res.action.status, 'pending');
  assert.ok(res.action.summary.includes('2 unfinished tasks'));
  assert.equal(
    queries.some((q) => q.sql.toUpperCase().includes('UPDATE TASKS')),
    false
  );
});

test('processMorningBriefing uses fallback briefing when AI service is unavailable', async () => {
  const res = await processMorningBriefing('u1', new Date('2026-12-06T08:00:00+05:30'), {
    getSettingsFn: async () => ({ timezone: 'Asia/Kolkata' }),
    getBriefingFn: async () => ({
      source: 'fallback',
      bullets: [{ id: 'b1', text: '3 pending tasks today' }],
    }),
    createNotifFn: async (n) => ({ id: 'notif-b1', ...n }),
  });

  assert.equal(res.briefing.source, 'fallback');
  assert.equal(res.notification.type, 'briefing');
  assert.ok(res.notification.body.includes('3 pending tasks today'));
});

