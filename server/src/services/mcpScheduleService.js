import { query } from '../db/pool.js';
import { getLocalTimeParts } from '../jobs/timezone.js';
import { getUserSettings } from './settingsService.js';

function parseHHMMToMinutes(hhmm) {
  const [h, m] = (hhmm || '09:00').split(':').map(Number);
  return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
}

function minutesToHHMM(mins) {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(mins)));
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * Get the UTC offset string (e.g. "+05:30", "-04:00", "Z") for a date/time in an IANA timezone.
 */
function getTimeZoneOffsetSuffix(dateStr, timeZone) {
  const probe = new Date(`${dateStr}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'shortOffset',
  }).formatToParts(probe);
  const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || 'GMT';
  if (tzPart === 'GMT' || tzPart === 'UTC') return 'Z';
  const match = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return 'Z';
  const sign = match[1];
  const hh = match[2].padStart(2, '0');
  const mm = (match[3] || '00').padStart(2, '0');
  return `${sign}${hh}:${mm}`;
}

function toLocalIso(dateStr, mins, timeZone) {
  const hhmm = minutesToHHMM(mins);
  const suffix = getTimeZoneOffsetSuffix(dateStr, timeZone);
  return `${dateStr}T${hhmm}:00${suffix}`;
}

/**
 * Pure helper to compute free time slots within working hours for a given date.
 */
export function computeFreeTimeSlots({
  date,
  minMinutes = 30,
  workingHoursStart = '09:00',
  workingHoursEnd = '18:00',
  timezone = 'Asia/Kolkata',
  tasks = [],
}) {
  const workStart = parseHHMMToMinutes(workingHoursStart);
  const workEnd = parseHHMMToMinutes(workingHoursEnd);

  if (workEnd <= workStart) {
    return {
      date,
      timezone,
      working_hours: { start: workingHoursStart, end: workingHoursEnd },
      min_minutes: minMinutes,
      busy_slots: [],
      free_slots: [],
    };
  }

  const busyIntervals = [];
  for (const task of tasks) {
    if (task.status === 'done') continue;
    if (!task.scheduled_start || !task.scheduled_end) continue;

    const startDt = new Date(task.scheduled_start);
    const endDt = new Date(task.scheduled_end);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || endDt <= startDt) {
      continue;
    }

    const startLocal = getLocalTimeParts(startDt, timezone);
    const endLocal = getLocalTimeParts(endDt, timezone);

    // Determine effective [startMin, endMin] on target `date`
    let sMin = null;
    let eMin = null;

    if (startLocal.dateStr === date && endLocal.dateStr === date) {
      sMin = startLocal.minutesOfDay;
      eMin = endLocal.minutesOfDay;
    } else if (startLocal.dateStr < date && endLocal.dateStr === date) {
      sMin = 0;
      eMin = endLocal.minutesOfDay;
    } else if (startLocal.dateStr === date && endLocal.dateStr > date) {
      sMin = startLocal.minutesOfDay;
      eMin = 24 * 60;
    } else if (startLocal.dateStr < date && endLocal.dateStr > date) {
      sMin = 0;
      eMin = 24 * 60;
    }

    if (sMin === null || eMin === null) continue;
    const clampedStart = Math.max(workStart, sMin);
    const clampedEnd = Math.min(workEnd, eMin);
    if (clampedEnd > clampedStart) {
      busyIntervals.push({
        start: clampedStart,
        end: clampedEnd,
        title: task.title || null,
      });
    }
  }

  // Sort and merge overlapping busy intervals
  busyIntervals.sort((a, b) => a.start - b.start || a.end - b.end);
  const merged = [];
  for (const iv of busyIntervals) {
    const prev = merged[merged.length - 1];
    if (prev && iv.start <= prev.end) {
      prev.end = Math.max(prev.end, iv.end);
    } else {
      merged.push({ start: iv.start, end: iv.end });
    }
  }

  const freeSlots = [];
  let cursor = workStart;
  for (const busy of merged) {
    if (busy.start - cursor >= minMinutes) {
      freeSlots.push({
        start: minutesToHHMM(cursor),
        end: minutesToHHMM(busy.start),
        start_iso: toLocalIso(date, cursor, timezone),
        end_iso: toLocalIso(date, busy.start, timezone),
        duration_minutes: busy.start - cursor,
      });
    }
    cursor = Math.max(cursor, busy.end);
  }
  if (workEnd - cursor >= minMinutes) {
    freeSlots.push({
      start: minutesToHHMM(cursor),
      end: minutesToHHMM(workEnd),
      start_iso: toLocalIso(date, cursor, timezone),
      end_iso: toLocalIso(date, workEnd, timezone),
      duration_minutes: workEnd - cursor,
    });
  }

  return {
    date,
    timezone,
    working_hours: { start: workingHoursStart, end: workingHoursEnd },
    min_minutes: minMinutes,
    busy_slots: merged.map((b) => ({
      start: minutesToHHMM(b.start),
      end: minutesToHHMM(b.end),
      start_iso: toLocalIso(date, b.start, timezone),
      end_iso: toLocalIso(date, b.end, timezone),
      duration_minutes: b.end - b.start,
    })),
    free_slots: freeSlots,
  };
}

export async function getFreeTimeForUser(userId, { date, minMinutes = 30 } = {}) {
  const settings = await getUserSettings(userId);
  const timezone = settings.timezone || 'Asia/Kolkata';
  const targetDate = date || getLocalTimeParts(new Date(), timezone).dateStr;

  const { rows: tasks } = await query(
    `SELECT id, title, status, scheduled_start, scheduled_end
     FROM tasks
     WHERE user_id = $1
       AND status != 'done'
       AND scheduled_start IS NOT NULL
       AND scheduled_end IS NOT NULL`,
    [userId]
  );

  return computeFreeTimeSlots({
    date: targetDate,
    minMinutes,
    workingHoursStart: settings.working_hours_start || '09:00',
    workingHoursEnd: settings.working_hours_end || '18:00',
    timezone,
    tasks,
  });
}
