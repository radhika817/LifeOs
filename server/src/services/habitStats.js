function toDateStr(d) {
  return d.toISOString().slice(0, 10);
}

function addUtcDays(dateStr, offset) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return toDateStr(d);
}

function toCompletedMap(logs) {
  const map = new Map();
  for (const log of logs) {
    const key = String(log.log_date).slice(0, 10);
    map.set(key, Boolean(log.completed));
  }
  return map;
}

/**
 * Consecutive completed days ending today (or yesterday if today is not logged/completed yet).
 * @param {Array<{ log_date: string, completed: boolean }>} logs
 * @param {string} [todayStr]
 */
export function currentStreak(logs, todayStr = toDateStr(new Date())) {
  const map = toCompletedMap(logs);
  let streak = 0;

  for (let i = 0; i < 365; i++) {
    const dateKey = addUtcDays(todayStr, -i);
    if (map.get(dateKey) === true) {
      streak++;
    } else if (i === 0) {
      // Allow today to be unlogged yet without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Longest consecutive run of completed days in the provided logs.
 * @param {Array<{ log_date: string, completed: boolean }>} logs
 */
export function longestStreak(logs) {
  const completedDates = Array.from(
    new Set(
      logs
        .filter((l) => Boolean(l.completed))
        .map((l) => String(l.log_date).slice(0, 10))
    )
  ).sort();

  if (completedDates.length === 0) return 0;

  let best = 1;
  let run = 1;

  for (let i = 1; i < completedDates.length; i++) {
    const expectedNext = addUtcDays(completedDates[i - 1], 1);
    if (completedDates[i] === expectedNext) {
      run++;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  return best;
}

/**
 * Percentage of completed / expected over the last N days, respecting targetPerWeek.
 * @param {Array<{ log_date: string, completed: boolean }>} logs
 * @param {number} [days]
 * @param {number} [targetPerWeek]
 * @param {string} [todayStr]
 */
export function successRate(
  logs,
  days = 30,
  targetPerWeek = 7,
  todayStr = toDateStr(new Date())
) {
  if (days <= 0) return 0;
  const startStr = addUtcDays(todayStr, -(days - 1));
  const map = toCompletedMap(logs);

  let completedCount = 0;
  for (let i = 0; i < days; i++) {
    const dateKey = addUtcDays(startStr, i);
    if (map.get(dateKey) === true) {
      completedCount++;
    }
  }

  const clampedTarget = Math.min(7, Math.max(1, Number(targetPerWeek) || 7));
  const expected = Math.max(1, Math.round((clampedTarget / 7) * days));
  return Math.min(100, Math.round((completedCount / expected) * 100));
}

/**
 * Per-weekday completion over the last 7 days ending todayStr.
 * @param {Array<{ log_date: string, completed: boolean }>} logs
 * @param {string} [todayStr]
 */
export function weeklyConsistency(logs, todayStr = toDateStr(new Date())) {
  const map = toCompletedMap(logs);
  const result = [];

  for (let i = 6; i >= 0; i--) {
    const dateKey = addUtcDays(todayStr, -i);
    const d = new Date(`${dateKey}T00:00:00Z`);
    const weekday = d.toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    });

    result.push({
      log_date: dateKey,
      weekday,
      completed: map.get(dateKey) ?? false,
      logged: map.has(dateKey),
    });
  }

  return result;
}

