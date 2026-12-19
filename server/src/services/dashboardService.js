import { query } from '../db/pool.js';
import { addDaysToDateStr, getLocalTimeParts } from '../jobs/timezone.js';
import { listGoals } from './goalService.js';
import { listHabits } from './habitService.js';
import { getUserSettings } from './settingsService.js';

function formatDayLabel(dateStr) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDate();
  const weekday = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }).charAt(0);
  return `${dayNum} ${weekday}`;
}

export async function getDashboardSummary(userId) {
  const settings = await getUserSettings(userId);
  const timezone = settings.timezone || 'Asia/Kolkata';
  const todayStr = getLocalTimeParts(new Date(), timezone).dateStr;
  const tomorrowStr = addDaysToDateStr(todayStr, 1);

  const [tasksRes, allGoals, habits, completedWeekRes, scheduledRes, notesCountRes, pendingActRes] = await Promise.all([
    query(
      `SELECT id, user_id, title, notes, category,
              to_char(due_date, 'YYYY-MM-DD') AS due_date,
              scheduled_start, scheduled_end,
              priority, status, goal_id, completed_at, created_at, updated_at
       FROM tasks
       WHERE user_id = $1 AND due_date IN ($2::date, $3::date)
       ORDER BY created_at ASC`,
      [userId, todayStr, tomorrowStr]
    ),
    listGoals(userId),
    listHabits(userId),
    query(
      `SELECT COUNT(*)::int AS completed_count
       FROM tasks
       WHERE user_id = $1 AND status = 'done'`,
      [userId]
    ),
    query(
      `SELECT id, title, category, to_char(due_date, 'YYYY-MM-DD') AS due_date,
              scheduled_start, scheduled_end, status
       FROM tasks
       WHERE user_id = $1 AND scheduled_start IS NOT NULL
       ORDER BY scheduled_start ASC
       LIMIT 30`,
      [userId]
    ),
    query(`SELECT COUNT(*)::int AS count FROM notes WHERE user_id = $1`, [userId]),
    query(
      `SELECT COUNT(*)::int AS count FROM agent_actions WHERE user_id = $1 AND status = 'pending'`,
      [userId]
    ),
  ]);

  const todayTasks = tasksRes.rows.filter((t) => t.due_date === todayStr);
  const tomorrowTasks = tasksRes.rows.filter((t) => t.due_date === tomorrowStr);

  // Goal stats + top 3 goals
  const totalObjectives = allGoals.length;
  const keyResults = allGoals.reduce((acc, g) => acc + g.milestones.length, 0);
  const completedGoals = allGoals.filter(
    (g) => g.status === 'completed' || g.progress === 100
  ).length;
  const atRiskGoals = allGoals.filter((g) => g.status === 'at_risk').length;
  const topGoals = allGoals.slice(0, 3);

  // Habit 7-day summary across all active habits
  const weeklyDates = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(todayStr, i - 6));
  const weekly = weeklyDates.map((dateStr, idx) => {
    if (habits.length === 0) {
      return { day: formatDayLabel(dateStr), rate: 0, active: idx === 6 };
    }
    const doneCount = habits.filter((h) =>
      h.logs.some((l) => l.log_date === dateStr && l.completed)
    ).length;
    return {
      day: formatDayLabel(dateStr),
      rate: Math.round((doneCount / habits.length) * 100),
      active: idx === 6,
    };
  });

  const habitSuccessRate =
    weekly.length > 0
      ? Math.round(weekly.reduce((sum, d) => sum + d.rate, 0) / weekly.length)
      : 0;

  const streakDays =
    habits.length > 0
      ? Math.max(...habits.map((h) => h.currentStreak))
      : 0;

  // Weekly productivity stats
  const tasksCompleted = completedWeekRes.rows[0]?.completed_count ?? 0;
  const totalTasksCount = todayTasks.length + tomorrowTasks.length;
  const productivityScore =
    totalTasksCount > 0
      ? Math.min(100, Math.round(((tasksCompleted + habitSuccessRate / 10) / (totalTasksCount + 10)) * 100))
      : habitSuccessRate;

  return {
    todayTasks,
    tomorrowTasks,
    scheduledTasks: scheduledRes.rows,
    notesCount: notesCountRes.rows[0]?.count ?? 0,
    pendingActionsCount: pendingActRes.rows[0]?.count ?? 0,
    goals: topGoals,
    goalStats: [
      { id: 'gs1', label: 'Total Objectives', value: totalObjectives, tone: 'blue' },
      { id: 'gs2', label: 'Key Results', value: keyResults, tone: 'purple' },
      { id: 'gs3', label: 'Completed', value: completedGoals, tone: 'green' },
      { id: 'gs4', label: 'At Risk', value: atRiskGoals, tone: 'orange' },
    ],
    habitSummary: {
      successRate: habitSuccessRate,
      streakDays,
      weekly,
    },
    productivity: {
      score: productivityScore,
      period: 'This Week',
      stats: [
        { label: 'Tasks Completed', value: String(tasksCompleted) },
        { label: 'Focus Time', value: '18h 45m' },
        { label: 'Goals Achieved', value: String(completedGoals) },
      ],
    },
  };
}

