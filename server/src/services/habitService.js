import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

function getLastNDates(n) {
  const dates = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

function computeStreak(logsByDate) {
  let streak = 0;
  const now = new Date();
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    if (logsByDate.get(key) === true) {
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

export async function listHabits(userId) {
  const { rows: habits } = await query(
    `SELECT id, user_id, name, icon, frequency, target_per_week, archived, created_at, updated_at
     FROM habits
     WHERE user_id = $1 AND archived = FALSE
     ORDER BY created_at ASC`,
    [userId]
  );

  if (habits.length === 0) return [];

  const habitIds = habits.map((h) => h.id);
  const { rows: logs } = await query(
    `SELECT id, habit_id, to_char(log_date, 'YYYY-MM-DD') AS log_date, completed
     FROM habit_logs
     WHERE user_id = $1
       AND habit_id = ANY($2::uuid[])
       AND log_date >= CURRENT_DATE - INTERVAL '59 days'
     ORDER BY log_date ASC`,
    [userId, habitIds]
  );

  const last7Dates = getLastNDates(7);
  const logsByHabit = new Map();

  for (const log of logs) {
    if (!logsByHabit.has(log.habit_id)) {
      logsByHabit.set(log.habit_id, new Map());
    }
    logsByHabit.get(log.habit_id).set(log.log_date, log.completed);
  }

  return habits.map((habit) => {
    const map = logsByHabit.get(habit.id) ?? new Map();
    const last7Logs = last7Dates.map((date) => ({
      log_date: date,
      completed: map.get(date) ?? false,
    }));
    const completedIn7 = last7Logs.filter((l) => l.completed).length;
    const successRate = Math.round((completedIn7 / 7) * 100);
    const currentStreak = computeStreak(map);

    return {
      ...habit,
      logs: last7Logs,
      currentStreak,
      successRate,
    };
  });
}

export async function createHabit(userId, data) {
  const {
    rows: [habit],
  } = await query(
    `INSERT INTO habits (user_id, name, icon, frequency, target_per_week, archived)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, user_id, name, icon, frequency, target_per_week, archived, created_at, updated_at`,
    [
      userId,
      data.name,
      data.icon ?? null,
      data.frequency ?? 'daily',
      data.target_per_week ?? 7,
      data.archived ?? false,
    ]
  );

  return { ...habit, logs: [], currentStreak: 0, successRate: 0 };
}

export async function updateHabit(userId, habitId, data) {
  const fields = [];
  const params = [];
  let idx = 1;

  for (const key of ['name', 'icon', 'frequency', 'target_per_week', 'archived']) {
    if (key in data) {
      fields.push(`${key} = $${idx++}`);
      params.push(data[key]);
    }
  }

  fields.push('updated_at = NOW()');
  params.push(habitId, userId);

  const { rows } = await query(
    `UPDATE habits
     SET ${fields.join(', ')}
     WHERE id = $${idx++} AND user_id = $${idx}
     RETURNING id, user_id, name, icon, frequency, target_per_week, archived, created_at, updated_at`,
    params
  );

  if (rows.length === 0) {
    throw new AppError('Habit not found', 404);
  }

  return rows[0];
}

export async function deleteHabit(userId, habitId) {
  const { rowCount } = await query(
    'DELETE FROM habits WHERE id = $1 AND user_id = $2',
    [habitId, userId]
  );

  if (rowCount === 0) {
    throw new AppError('Habit not found', 404);
  }
}

export async function logHabitDay(userId, habitId, data) {
  const habitCheck = await query(
    'SELECT id FROM habits WHERE id = $1 AND user_id = $2',
    [habitId, userId]
  );
  if (habitCheck.rows.length === 0) {
    throw new AppError('Habit not found', 404);
  }

  const logDate = data.log_date ?? new Date().toISOString().slice(0, 10);
  const completed = data.completed ?? true;

  const {
    rows: [log],
  } = await query(
    `INSERT INTO habit_logs (user_id, habit_id, log_date, completed)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (habit_id, log_date)
     DO UPDATE SET completed = EXCLUDED.completed, updated_at = NOW()
     RETURNING id, user_id, habit_id, to_char(log_date, 'YYYY-MM-DD') AS log_date, completed, created_at, updated_at`,
    [userId, habitId, logDate, completed]
  );

  return log;
}

