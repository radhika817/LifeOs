import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import {
  currentStreak,
  longestStreak,
  successRate,
  weeklyConsistency,
} from './habitStats.js';

function getDateStr(offset = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export async function listHabits(userId) {
  const { rows: habits } = await query(
    `SELECT id, user_id, name, icon, frequency, target_per_week,
            archived, stacked_after_habit_id, reminder_time,
            created_at, updated_at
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
       AND log_date >= CURRENT_DATE - INTERVAL '90 days'
     ORDER BY log_date ASC`,
    [userId, habitIds]
  );

  const logsByHabit = new Map();
  for (const log of logs) {
    if (!logsByHabit.has(log.habit_id)) {
      logsByHabit.set(log.habit_id, []);
    }
    logsByHabit.get(log.habit_id).push(log);
  }

  const todayStr = getDateStr(0);

  return habits.map((habit) => {
    const habitLogs = logsByHabit.get(habit.id) ?? [];
    const last7 = weeklyConsistency(habitLogs, todayStr);
    const logMap = new Map(habitLogs.map((l) => [l.log_date, l.completed]));

    const logs30 = Array.from({ length: 30 }, (_, idx) => {
      const dateStr = getDateStr(idx - 29);
      return {
        log_date: dateStr,
        completed: logMap.get(dateStr) ?? false,
      };
    });

    return {
      ...habit,
      logs: last7,
      logs30,
      todayDone: logMap.get(todayStr) ?? false,
      currentStreak: currentStreak(habitLogs, todayStr),
      longestStreak: longestStreak(habitLogs),
      successRate: successRate(habitLogs, 30, habit.target_per_week, todayStr),
    };
  });
}

export async function createHabit(userId, data) {
  const {
    rows: [habit],
  } = await query(
    `INSERT INTO habits (
       user_id, name, icon, frequency, target_per_week,
       archived, stacked_after_habit_id, reminder_time
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, user_id, name, icon, frequency, target_per_week,
               archived, stacked_after_habit_id, reminder_time,
               created_at, updated_at`,
    [
      userId,
      data.name,
      data.icon ?? null,
      data.frequency ?? 'daily',
      data.target_per_week ?? 7,
      data.archived ?? false,
      data.stacked_after_habit_id ?? null,
      data.reminder_time ?? null,
    ]
  );

  return {
    ...habit,
    logs: weeklyConsistency([]),
    logs30: [],
    todayDone: false,
    currentStreak: 0,
    longestStreak: 0,
    successRate: 0,
  };
}

export async function updateHabit(userId, habitId, data) {
  if (data.stacked_after_habit_id === habitId) {
    throw new AppError('A habit cannot be stacked after itself', 400);
  }

  const fields = [];
  const params = [];
  let idx = 1;

  for (const key of [
    'name',
    'icon',
    'frequency',
    'target_per_week',
    'archived',
    'stacked_after_habit_id',
    'reminder_time',
  ]) {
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
     RETURNING id, user_id, name, icon, frequency, target_per_week,
               archived, stacked_after_habit_id, reminder_time,
               created_at, updated_at`,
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

  const logDate = data.log_date ?? getDateStr(0);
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
