import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

export async function listTasks(userId, filters = {}) {
  const conditions = ['user_id = $1'];
  const params = [userId];
  let idx = 2;

  if (filters.date) {
    conditions.push(`due_date = $${idx++}`);
    params.push(filters.date);
  }
  if (filters.status) {
    conditions.push(`status = $${idx++}`);
    params.push(filters.status);
  }
  if (filters.category) {
    conditions.push(`category = $${idx++}`);
    params.push(filters.category);
  }

  const { rows } = await query(
    `SELECT id, user_id, title, notes, category,
            to_char(due_date, 'YYYY-MM-DD') AS due_date,
            scheduled_start, scheduled_end, priority, status,
            goal_id, completed_at, created_at, updated_at
     FROM tasks
     WHERE ${conditions.join(' AND ')}
     ORDER BY due_date ASC NULLS LAST, created_at ASC`,
    params
  );

  return rows;
}

export async function createTask(userId, data) {
  const completedAt = data.status === 'done' ? new Date() : null;
  const {
    rows: [task],
  } = await query(
    `INSERT INTO tasks (
       user_id, title, notes, category, due_date,
       scheduled_start, scheduled_end, priority, status, goal_id, completed_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id, user_id, title, notes, category,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               scheduled_start, scheduled_end, priority, status,
               goal_id, completed_at, created_at, updated_at`,
    [
      userId,
      data.title,
      data.notes ?? null,
      data.category ?? 'other',
      data.due_date ?? null,
      data.scheduled_start ?? null,
      data.scheduled_end ?? null,
      data.priority ?? 'medium',
      data.status ?? 'todo',
      data.goal_id ?? null,
      completedAt,
    ]
  );

  return task;
}

export async function updateTask(userId, taskId, data) {
  const fields = [];
  const params = [];
  let idx = 1;

  const allowed = [
    'title',
    'notes',
    'category',
    'due_date',
    'scheduled_start',
    'scheduled_end',
    'priority',
    'status',
    'goal_id',
  ];

  for (const key of allowed) {
    if (key in data) {
      fields.push(`${key} = $${idx++}`);
      params.push(data[key]);
    }
  }

  if ('status' in data) {
    fields.push(`completed_at = $${idx++}`);
    params.push(data.status === 'done' ? new Date() : null);
  }

  fields.push('updated_at = NOW()');
  params.push(taskId, userId);

  const { rows } = await query(
    `UPDATE tasks
     SET ${fields.join(', ')}
     WHERE id = $${idx++} AND user_id = $${idx}
     RETURNING id, user_id, title, notes, category,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               scheduled_start, scheduled_end, priority, status,
               goal_id, completed_at, created_at, updated_at`,
    params
  );

  if (rows.length === 0) {
    throw new AppError('Task not found', 404);
  }

  return rows[0];
}

export async function toggleTaskStatus(userId, taskId) {
  const { rows } = await query(
    `UPDATE tasks
     SET status = CASE WHEN status = 'done' THEN 'todo' ELSE 'done' END,
         completed_at = CASE WHEN status = 'done' THEN NULL ELSE NOW() END,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, title, notes, category,
               to_char(due_date, 'YYYY-MM-DD') AS due_date,
               scheduled_start, scheduled_end, priority, status,
               goal_id, completed_at, created_at, updated_at`,
    [taskId, userId]
  );

  if (rows.length === 0) {
    throw new AppError('Task not found', 404);
  }

  return rows[0];
}

export async function deleteTask(userId, taskId) {
  const { rowCount } = await query(
    'DELETE FROM tasks WHERE id = $1 AND user_id = $2',
    [taskId, userId]
  );

  if (rowCount === 0) {
    throw new AppError('Task not found', 404);
  }
}

