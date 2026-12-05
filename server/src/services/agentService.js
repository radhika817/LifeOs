import crypto from 'node:crypto';
import { z } from 'zod';
import { pool, query } from '../db/pool.js';
import { mintInternalToken } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const AI_SERVICE_SECRET = process.env.AI_SERVICE_SECRET || '';

const createTaskActionSchema = z.object({
  title: z.string().trim().min(1).max(250),
  notes: z.string().max(5000).nullable().optional(),
  category: z.enum(['work', 'health', 'study', 'family', 'other']).optional().default('other'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  scheduled_start: z.string().nullable().optional(),
  scheduled_end: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional().default('medium'),
  goal_id: z.string().uuid().nullable().optional(),
});

const updateTaskActionSchema = z.object({
  task_id: z.string().uuid(),
  title: z.string().trim().min(1).max(250).optional(),
  notes: z.string().max(5000).nullable().optional(),
  category: z.enum(['work', 'health', 'study', 'family', 'other']).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  scheduled_start: z.string().nullable().optional(),
  scheduled_end: z.string().nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
});

const rescheduleTasksActionSchema = z.object({
  items: z
    .array(
      z.object({
        task_id: z.string().uuid(),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        scheduled_start: z.string().nullable().optional(),
        scheduled_end: z.string().nullable().optional(),
      })
    )
    .min(1),
});

const deleteTaskActionSchema = z.object({
  task_id: z.string().uuid(),
});

export async function createPendingAction(userId, data) {
  const {
    rows: [action],
  } = await query(
    `INSERT INTO agent_actions (user_id, agent_name, action_type, summary, conversation_id, payload, status)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, 'pending')
     RETURNING id, user_id, agent_name, action_type, summary, conversation_id, payload, status, created_at`,
    [
      userId,
      data.agent_name,
      data.action_type,
      data.summary ?? null,
      data.conversation_id ?? null,
      JSON.stringify(data.payload ?? {}),
    ]
  );

  return action;
}

export async function listActions(userId, status) {
  const params = [userId];
  let where = 'user_id = $1';
  if (status) {
    params.push(status);
    where += ' AND status = $2';
  }

  const { rows } = await query(
    `SELECT id, user_id, agent_name, action_type, summary, conversation_id,
            payload, status, created_at, resolved_at
     FROM agent_actions
     WHERE ${where}
     ORDER BY created_at DESC
     LIMIT 50`,
    params
  );

  return rows;
}

export async function getChatHistory(userId) {
  const { rows } = await query(
    `SELECT id, role, content, created_at
     FROM chat_messages
     WHERE user_id = $1
     ORDER BY created_at ASC
     LIMIT 50`,
    [userId]
  );
  return rows;
}

export async function applyActionInTransaction(client, userId, actionId) {
  const { rows } = await client.query(
    `SELECT * FROM agent_actions WHERE id = $1 AND user_id = $2 FOR UPDATE`,
    [actionId, userId]
  );

  if (rows.length === 0) {
    throw new AppError('Action not found', 404);
  }

  const action = rows[0];
  if (action.status !== 'pending') {
    throw new AppError(`Action has already been ${action.status}`, 409);
  }

  let result = null;

  if (action.action_type === 'create_task') {
    const parsed = createTaskActionSchema.parse(action.payload);
    const {
      rows: [task],
    } = await client.query(
      `INSERT INTO tasks (
         user_id, title, notes, category, due_date,
         scheduled_start, scheduled_end, priority, status, goal_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'todo', $9)
       RETURNING id, title, category, to_char(due_date, 'YYYY-MM-DD') AS due_date,
                 scheduled_start, scheduled_end, priority, status`,
      [
        userId,
        parsed.title,
        parsed.notes ?? null,
        parsed.category,
        parsed.due_date ?? null,
        parsed.scheduled_start ?? null,
        parsed.scheduled_end ?? null,
        parsed.priority,
        parsed.goal_id ?? null,
      ]
    );
    result = { task };
  } else if (action.action_type === 'update_task') {
    const parsed = updateTaskActionSchema.parse(action.payload);
    const fields = [];
    const params = [];
    let idx = 1;
    for (const key of [
      'title',
      'notes',
      'category',
      'due_date',
      'scheduled_start',
      'scheduled_end',
      'priority',
      'status',
    ]) {
      if (key in parsed && parsed[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        params.push(parsed[key]);
      }
    }
    if (fields.length > 0) {
      fields.push('updated_at = NOW()');
      params.push(parsed.task_id, userId);
      const { rows: updated } = await client.query(
        `UPDATE tasks SET ${fields.join(', ')} WHERE id = $${idx++} AND user_id = $${idx} RETURNING id, title, status`,
        params
      );
      if (updated.length === 0) throw new AppError('Target task not found', 404);
      result = { task: updated[0] };
    }
  } else if (action.action_type === 'reschedule_tasks') {
    const parsed = rescheduleTasksActionSchema.parse(action.payload);
    const updatedTasks = [];
    for (const item of parsed.items) {
      const { rows: updated } = await client.query(
        `UPDATE tasks
         SET due_date = COALESCE($1, due_date),
             scheduled_start = COALESCE($2, scheduled_start),
             scheduled_end = COALESCE($3, scheduled_end),
             updated_at = NOW()
         WHERE id = $4 AND user_id = $5
         RETURNING id, title, to_char(due_date, 'YYYY-MM-DD') AS due_date, scheduled_start, scheduled_end`,
        [
          item.due_date ?? null,
          item.scheduled_start ?? null,
          item.scheduled_end ?? null,
          item.task_id,
          userId,
        ]
      );
      if (updated.length > 0) updatedTasks.push(updated[0]);
    }
    result = { tasks: updatedTasks };
  } else if (action.action_type === 'delete_task') {
    const parsed = deleteTaskActionSchema.parse(action.payload);
    const { rowCount } = await client.query(
      'DELETE FROM tasks WHERE id = $1 AND user_id = $2',
      [parsed.task_id, userId]
    );
    if (rowCount === 0) throw new AppError('Target task not found', 404);
    result = { deleted: parsed.task_id };
  } else {
    throw new AppError(`Unsupported action type: ${action.action_type}`, 400);
  }

  const {
    rows: [appliedAction],
  } = await client.query(
    `UPDATE agent_actions
     SET status = 'applied', resolved_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, agent_name, action_type, summary, conversation_id, payload, status, created_at, resolved_at`,
    [actionId, userId]
  );

  return { action: appliedAction, result };
}

export async function confirmAction(userId, actionId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const outcome = await applyActionInTransaction(client, userId, actionId);
    await client.query('COMMIT');
    return outcome;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function confirmAllActions(userId, actionIds) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const outcomes = [];
    for (const id of actionIds) {
      const outcome = await applyActionInTransaction(client, userId, id);
      outcomes.push(outcome);
    }
    await client.query('COMMIT');
    return outcomes;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function rejectAction(userId, actionId) {
  const { rows } = await query(
    `UPDATE agent_actions
     SET status = 'rejected', resolved_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND user_id = $2 AND status = 'pending'
     RETURNING id, agent_name, action_type, summary, conversation_id, payload, status, created_at, resolved_at`,
    [actionId, userId]
  );

  if (rows.length === 0) {
    const existing = await query(
      'SELECT status FROM agent_actions WHERE id = $1 AND user_id = $2',
      [actionId, userId]
    );
    if (existing.rows.length === 0) {
      throw new AppError('Action not found', 404);
    }
    throw new AppError(`Action has already been ${existing.rows[0].status}`, 409);
  }

  return rows[0];
}

export async function runAgentChat(userId, message) {
  // 1. Store user message
  await query(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'user', $2)`,
    [userId, message]
  );

  // 2. Load recent history
  const { rows: historyRows } = await query(
    `SELECT role, content
     FROM chat_messages
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 10`,
    [userId]
  );
  const history = historyRows.reverse().slice(0, -1); // exclude just-inserted user message

  // 3. Mint short-lived internal token (5 min)
  const internalToken = mintInternalToken(userId);
  const conversationId = crypto.randomUUID();

  // 4. Call Python AI service /agent/run
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50000);

  let aiData;
  try {
    const res = await fetch(`${AI_SERVICE_URL}/agent/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Secret': AI_SERVICE_SECRET,
      },
      body: JSON.stringify({
        message,
        history,
        user_id: userId,
        internal_token: internalToken,
        conversation_id: conversationId,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AppError(
        body.detail || 'AI assistant is currently unavailable',
        res.status === 503 ? 503 : 502
      );
    }
    aiData = body;
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof AppError) throw err;
    throw new AppError('Could not reach the AI service. Please ensure it is running.', 503);
  }

  // 5. Store assistant reply
  const reply = aiData.reply || 'Done.';
  await query(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'assistant', $2)`,
    [userId, reply]
  );

  // 6. Fetch pending actions created during this turn
  const actionIds = Array.isArray(aiData.proposed_action_ids) ? aiData.proposed_action_ids : [];
  let actions = [];
  if (actionIds.length > 0) {
    const { rows } = await query(
      `SELECT id, user_id, agent_name, action_type, summary, conversation_id,
              payload, status, created_at, resolved_at
       FROM agent_actions
       WHERE user_id = $1 AND id = ANY($2::uuid[])
       ORDER BY created_at ASC`,
      [userId, actionIds]
    );
    actions = rows;
  }

  return {
    reply,
    actions,
    trace: Array.isArray(aiData.trace) ? aiData.trace : [],
    conversation_id: conversationId,
  };
}

