/**
 * Compute goal progress (0-100) and automatic status ('active' | 'completed' | 'at_risk').
 *
 * Rules:
 * - When milestones exist, progress = percentage of completed milestones.
 * - Status becomes 'completed' when all milestones are done (or progress === 100 with milestones).
 * - Status becomes 'at_risk' when due_date is in under 7 days and progress < 50.
 * - Otherwise status is 'active'.
 *
 * @param {{
 *   dueDate?: string | Date | null,
 *   milestones?: Array<{ completed: boolean }>,
 *   currentProgress?: number,
 *   now?: Date,
 * }} params
 */
export function computeGoalProgressAndStatus({
  dueDate = null,
  milestones = [],
  currentProgress = 0,
  now = new Date(),
}) {
  const hasMilestones = Array.isArray(milestones) && milestones.length > 0;
  const completedCount = hasMilestones
    ? milestones.filter((m) => Boolean(m.completed)).length
    : 0;

  const progress = hasMilestones
    ? Math.round((completedCount / milestones.length) * 100)
    : Math.min(100, Math.max(0, Number(currentProgress) || 0));

  if (hasMilestones && completedCount === milestones.length) {
    return { progress: 100, status: 'completed' };
  }

  if (dueDate) {
    const dueStr =
      dueDate instanceof Date
        ? dueDate.toISOString().slice(0, 10)
        : String(dueDate).slice(0, 10);
    const todayStr = now.toISOString().slice(0, 10);

    const dueMs = Date.parse(`${dueStr}T00:00:00Z`);
    const todayMs = Date.parse(`${todayStr}T00:00:00Z`);

    if (!Number.isNaN(dueMs) && !Number.isNaN(todayMs)) {
      const diffDays = (dueMs - todayMs) / (1000 * 60 * 60 * 24);
      if (diffDays < 7 && progress < 50) {
        return { progress, status: 'at_risk' };
      }
    }
  }

  return { progress, status: 'active' };
}

