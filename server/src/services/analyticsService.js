import { query } from '../db/pool.js';
import { listGoals } from './goalService.js';
import { listHabits } from './habitService.js';

function getDateStr(offset = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function getScoreLabel(score) {
  if (score >= 85) return 'Excellent';
  if (score >= 65) return 'Strong';
  if (score >= 40) return 'Okay';
  return 'Weak';
}

export async function getAnalytics(userId, range = 'week') {
  const days = range === 'month' ? 30 : 7;
  const startDate = getDateStr(-(days - 1));
  const todayStr = getDateStr(0);

  const [tasksRes, goals, habits] = await Promise.all([
    query(
      `SELECT id, title, category, status,
              to_char(due_date, 'YYYY-MM-DD') AS due_date,
              to_char(completed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS completed_date
       FROM tasks
       WHERE user_id = $1`,
      [userId]
    ),
    listGoals(userId),
    listHabits(userId),
  ]);

  const allTasks = tasksRes.rows;

  // --- Tasks metrics ---
  const completedPerDay = Array.from({ length: days }, (_, idx) => {
    const date = getDateStr(idx - (days - 1));
    const d = new Date(`${date}T00:00:00Z`);
    const label =
      days === 7
        ? d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

    const count = allTasks.filter(
      (t) => t.status === 'done' && (t.completed_date === date || (!t.completed_date && t.due_date === date))
    ).length;

    return { date, label, completed: count };
  });

  const completedTasks = allTasks.filter((t) => t.status === 'done').length;
  const completionRate =
    allTasks.length > 0 ? Math.round((completedTasks / allTasks.length) * 100) : 0;

  const overdueCount = allTasks.filter(
    (t) => t.due_date && t.due_date < todayStr && t.status !== 'done'
  ).length;

  const categoryCounts = new Map();
  for (const t of allTasks) {
    categoryCounts.set(t.category, (categoryCounts.get(t.category) ?? 0) + 1);
  }
  const byCategory = Array.from(categoryCounts.entries()).map(([category, count]) => ({
    category: category.charAt(0).toUpperCase() + category.slice(1),
    count,
  }));

  // --- Goals metrics ---
  const goalCompletionPercentage =
    goals.length > 0
      ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
      : 0;
  const atRiskCount = goals.filter((g) => g.status === 'at_risk').length;

  // --- Habits & Consistency Breakdown ---
  // Consistency Score weights (sum = 100):
  // - Completion:     30 pts (avg completion rate across active habits)
  // - Streak:         25 pts (best current streak, capped at 14 days = full 25)
  // - Missed (inv):   20 pts (fewer missed logs in last 7 days = higher score)
  // - Stacks:         15 pts (habits linked via stacked_after_habit_id)
  // - Accountability: 10 pts (habits actively logged today)
  const totalHabits = habits.length;
  const doneToday = habits.filter((h) => h.todayDone).length;
  const bestStreak = totalHabits > 0 ? Math.max(...habits.map((h) => h.currentStreak)) : 0;
  const avgRate =
    totalHabits > 0
      ? Math.round(habits.reduce((sum, h) => sum + h.successRate, 0) / totalHabits)
      : 0;

  const weeklyTrendRaw = Array.from({ length: 7 }, (_, idx) => {
    const date = getDateStr(idx - 6);
    const d = new Date(`${date}T00:00:00Z`);
    const weekday = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    if (totalHabits === 0) {
      return { date, weekday, rate: 0 };
    }
    const doneOnDay = habits.filter((h) =>
      h.logs.some((l) => l.log_date === date && l.completed)
    ).length;
    return {
      date,
      weekday,
      rate: Math.round((doneOnDay / totalHabits) * 100),
    };
  });

  const maxTrendRate = Math.max(...weeklyTrendRaw.map((d) => d.rate), 0);
  const weeklyTrend = weeklyTrendRaw.map((d) => ({
    ...d,
    isBest: maxTrendRate > 0 && d.rate === maxTrendRate,
  }));

  const bestWeekdayObj =
    weeklyTrendRaw.length > 0
      ? weeklyTrendRaw.reduce((best, cur) => (cur.rate > best.rate ? cur : best), weeklyTrendRaw[0])
      : null;
  const bestWeekday = bestWeekdayObj ? bestWeekdayObj.weekday : 'N/A';

  const sortedByRate = [...habits].sort((a, b) => b.successRate - a.successRate);
  const bestHabit = sortedByRate[0]?.name ?? null;
  const worstHabit =
    sortedByRate.length > 1 ? sortedByRate[sortedByRate.length - 1].name : sortedByRate[0]?.name ?? null;

  // Missed logs in last 7 days
  const totalSlots7 = totalHabits * 7;
  const completedSlots7 = habits.reduce(
    (sum, h) => sum + h.logs.filter((l) => l.completed).length,
    0
  );
  const missedSlots7 = Math.max(0, totalSlots7 - completedSlots7);

  const completionPts = Math.round((avgRate / 100) * 30);
  const streakPts = Math.min(25, Math.round((bestStreak / 14) * 25));
  const missedInvPts =
    totalSlots7 > 0 ? Math.round(((totalSlots7 - missedSlots7) / totalSlots7) * 20) : 0;
  const stackedCount = habits.filter((h) => Boolean(h.stacked_after_habit_id)).length;
  const stacksPts =
    totalHabits > 0
      ? Math.min(15, Math.round((Math.max(1, stackedCount) / Math.max(1, totalHabits)) * 15))
      : 0;
  const accountabilityPts =
    totalHabits > 0 ? Math.round((doneToday / totalHabits) * 10) : 0;

  const consistencyScore =
    totalHabits > 0
      ? Math.min(
          100,
          completionPts + streakPts + missedInvPts + stacksPts + accountabilityPts
        )
      : 0;

  const consistencyBreakdown = [
    { key: 'completion', label: 'Completion', score: completionPts, max: 30, color: '#8B5CF6' },
    { key: 'streak', label: 'Streak', score: streakPts, max: 25, color: '#2DD4BF' },
    { key: 'missed', label: 'Missed (inv)', score: missedInvPts, max: 20, color: '#E8907F' },
    { key: 'stacks', label: 'Stacks', score: stacksPts, max: 15, color: '#F59E0B' },
    { key: 'accountability', label: 'Accountability', score: accountabilityPts, max: 10, color: '#3B82F6' },
  ];

  // --- Rule-based Insights (no AI yet) ---
  const insights = [];
  if (bestWeekday && maxTrendRate > 0) {
    insights.push(
      `Your strongest habit day this week is ${bestWeekday} with ${maxTrendRate}% completion.`
    );
  }
  if (worstHabit && sortedByRate.length > 0) {
    const worst = sortedByRate[sortedByRate.length - 1];
    const missedRecent = worst.logs.slice(-5).filter((l) => !l.completed).length;
    if (missedRecent >= 2) {
      insights.push(
        `Your "${worst.name}" habit missed ${missedRecent} of the last 5 days — consider stacking it after an anchor habit.`
      );
    } else {
      insights.push(
        `"${bestHabit}" is your top-performing habit at ${sortedByRate[0].successRate}% over the last 30 days.`
      );
    }
  }
  if (overdueCount > 0) {
    insights.push(
      `You have ${overdueCount} overdue task${overdueCount > 1 ? 's' : ''} — reschedule or knock out the quickest one first.`
    );
  } else if (allTasks.length > 0) {
    insights.push(
      `Zero overdue tasks! Your overall task completion rate is ${completionRate}%.`
    );
  }
  if (atRiskCount > 0) {
    insights.push(
      `${atRiskCount} goal${atRiskCount > 1 ? 's are' : ' is'} currently At Risk (due within 7 days and under 50% complete).`
    );
  }

  return {
    range,
    startDate,
    tasks: {
      completedPerDay,
      completionRate,
      byCategory,
      overdueCount,
      totalTasks: allTasks.length,
      completedTasks,
    },
    goals: {
      completionPercentage: goalCompletionPercentage,
      atRiskCount,
      items: goals.map((g) => ({
        id: g.id,
        title: g.title,
        progress: g.progress,
        status: g.status,
      })),
    },
    habits: {
      consistencyScore,
      label: getScoreLabel(consistencyScore),
      summary: `${doneToday}/${totalHabits} habits done today · ${bestStreak}-day streak · ${totalHabits - doneToday} remaining`,
      doneToday,
      totalHabits,
      bestStreak,
      successRate: avgRate,
      weeklyTrend,
      bestHabit,
      worstHabit,
      bestWeekday,
    },
    consistencyBreakdown,
    insights,
  };
}

