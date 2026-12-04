import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

async function recomputeGoalProgress(userId, goalId) {
  const { rows: milestones } = await query(
    `SELECT completed FROM milestones WHERE goal_id = $1 AND user_id = $2`,
    [goalId, userId]
  );

  if (milestones.length === 0) return;

  const completedCount = milestones.filter((m) => m.completed).length;
  const progress = Math.round((completedCount / milestones.length) * 100);

  await query(
    `UPDATE goals SET progress = $1, updated_at = NOW() WHERE id = $2 AND user_id = $3`,
    [progress, goalId, userId]
  );
}

export async function listGoals(userId) {
  const { rows: goals } = await query(
    `SELECT id, user_id, title, description, category,
            to_char(due_date, 'YYYY-MM-DD') AS due_date,
            status, priority, progress, created_at, updated_at
     FROM goals
     WHERE user_id = $1
     ORDER BY due_date ASC NULLS LAST, created_at ASC`,
    [userId]
  );

  if (goals.length === 0) return [];

  const goalIds = goals.map((g) => g.id);
  const { rows: milestones } = await query(
    `SELECT id, user_id, goal_id, title,
            to_char(due_date, 'YYYY-MM-DD') AS due_date,
            completed, created_at, updated_at
     FROM milestones
     WHERE user_id = $1 AND goal_id = ANY($2::uuid[])
     ORDER BY created_at ASC`,
    [userId, goalIds]
  );

  const byGoal = new Map();
  for (const m of milestones) {
    const list = byGoal.get(m.goal_id) ?? [];
    list.push(m);
    byGoal.set(m.goal_id, list);
  }

  return goals.map((goal) => {
    const list = byGoal.get(goal.id) ?? [];
    const computedProgress =
      list.length > 0
        ? Math.round((list.filter((m) => m.completed).length / list.length) * 100)
        : goal.progress;

    return {
      ...goal,
      progress: computedProgress,
      milestones: list,
    };
  });
}

export async function createGoal(userId, data) {
  const {
    rows: [goal],
  } = await query(
    `INSERT INTO goals (user_id, title, description, category, due_date, status, priority, progress)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, user_id, title, description, category,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               status, priority, progress, created_at, updated_at`,
    [
      userId,
      data.title,
      data.description ?? null,
      data.category ?? null,
      data.due_date ?? null,
      data.status ?? 'active',
      data.priority ?? 'medium',
      data.progress ?? 0,
    ]
  );

  return { ...goal, milestones: [] };
}

export async function updateGoal(userId, goalId, data) {
  const fields = [];
  const params = [];
  let idx = 1;

  const allowed = [
    'title',
    'description',
    'category',
    'due_date',
    'status',
    'priority',
    'progress',
  ];

  for (const key of allowed) {
    if (key in data) {
      fields.push(`${key} = $${idx++}`);
      params.push(data[key]);
    }
  }

  fields.push('updated_at = NOW()');
  params.push(goalId, userId);

  const { rows } = await query(
    `UPDATE goals
     SET ${fields.join(', ')}
     WHERE id = $${idx++} AND user_id = $${idx}
     RETURNING id, user_id, title, description, category,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               status, priority, progress, created_at, updated_at`,
    params
  );

  if (rows.length === 0) {
    throw new AppError('Goal not found', 404);
  }

  return rows[0];
}

export async function deleteGoal(userId, goalId) {
  const { rowCount } = await query(
    'DELETE FROM goals WHERE id = $1 AND user_id = $2',
    [goalId, userId]
  );

  if (rowCount === 0) {
    throw new AppError('Goal not found', 404);
  }
}

export async function createMilestone(userId, goalId, data) {
  const goalCheck = await query(
    'SELECT id FROM goals WHERE id = $1 AND user_id = $2',
    [goalId, userId]
  );
  if (goalCheck.rows.length === 0) {
    throw new AppError('Goal not found', 404);
  }

  const {
    rows: [milestone],
  } = await query(
    `INSERT INTO milestones (user_id, goal_id, title, due_date, completed)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, goal_id, title,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               completed, created_at, updated_at`,
    [userId, goalId, data.title, data.due_date ?? null, data.completed ?? false]
  );

  await recomputeGoalProgress(userId, goalId);
  return milestone;
}

export async function updateMilestone(userId, goalId, milestoneId, data) {
  const fields = [];
  const params = [];
  let idx = 1;

  for (const key of ['title', 'due_date', 'completed']) {
    if (key in data) {
      fields.push(`${key} = $${idx++}`);
      params.push(data[key]);
    }
  }

  fields.push('updated_at = NOW()');
  params.push(milestoneId, goalId, userId);

  const { rows } = await query(
    `UPDATE milestones
     SET ${fields.join(', ')}
     WHERE id = $${idx++} AND goal_id = $${idx++} AND user_id = $${idx}
     RETURNING id, user_id, goal_id, title,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               completed, created_at, updated_at`,
    params
  );

  if (rows.length === 0) {
    throw new AppError('Milestone not found', 404);
  }

  await recomputeGoalProgress(userId, goalId);
  return rows[0];
}

export async function deleteMilestone(userId, goalId, milestoneId) {
  const { rowCount } = await query(
    'DELETE FROM milestones WHERE id = $1 AND goal_id = $2 AND user_id = $3',
    [milestoneId, goalId, userId]
  );

  if (rowCount === 0) {
    throw new AppError('Milestone not found', 404);
  }

  await recomputeGoalProgress(userId, goalId);
}

