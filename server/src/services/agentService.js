import crypto from 'node:crypto';
import { z } from 'zod';
import { pool, query } from '../db/pool.js';
import { mintInternalToken } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { getDashboardSummary } from './dashboardService.js';
import { computeGoalProgressAndStatus } from './goalStatus.js';
import { createMemory } from './memoryService.js';

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const AI_SERVICE_SECRET = process.env.AI_SERVICE_SECRET || '';

// Daily morning briefing cache keyed by `${userId}:${YYYY-MM-DD}`
const briefingCache = new Map();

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

const createGoalActionSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  category: z.string().trim().max(50).nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional().default('medium'),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      })
    )
    .optional()
    .default([]),
});

const addMilestonesActionSchema = z.object({
  goal_id: z.string().uuid(),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
      })
    )
    .min(1),
});

const updateGoalActionSchema = z.object({
  goal_id: z.string().uuid(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  category: z.string().trim().max(50).nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['active', 'completed', 'at_risk']).optional(),
});

const saveMemoryActionSchema = z.object({
  content: z.string().trim().min(1).max(2000),
  kind: z.enum(['fact', 'preference', 'context']).optional().default('fact'),
  source_note_id: z.string().uuid().nullable().optional(),
});

const completeTaskActionSchema = z.object({
  task_id: z.string().uuid(),
});

const logHabitActionSchema = z.object({
  habit_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const saveNoteActionSchema = z.object({
  title: z.string().trim().min(1).max(250),
  content: z.string().max(20000).optional().default(''),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
});

export async function createPendingAction(userId, data) {
  const {
    rows: [action],
  } = await query(
    `INSERT INTO agent_actions (user_id, agent_name, action_type, summary, conversation_id, payload, status, source)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, 'pending', $7)
     RETURNING id, user_id, agent_name, action_type, summary, conversation_id, payload, status, source, created_at`,
    [
      userId,
      data.agent_name,
      data.action_type,
      data.summary ?? null,
      data.conversation_id ?? null,
      JSON.stringify(data.payload ?? {}),
      data.source ?? 'agent',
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
            payload, status, source, created_at, resolved_at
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

async function recomputeGoalInTx(client, userId, goalId) {
  const { rows: goals } = await client.query(
    `SELECT to_char(due_date, 'YYYY-MM-DD') AS due_date, progress
     FROM goals WHERE id = $1 AND user_id = $2`,
    [goalId, userId]
  );
  if (goals.length === 0) return;

  const { rows: milestones } = await client.query(
    `SELECT completed FROM milestones WHERE goal_id = $1 AND user_id = $2`,
    [goalId, userId]
  );

  const computed = computeGoalProgressAndStatus({
    dueDate: goals[0].due_date,
    milestones,
    currentProgress: goals[0].progress,
  });

  await client.query(
    `UPDATE goals SET progress = $1, status = $2, updated_at = NOW() WHERE id = $3 AND user_id = $4`,
    [computed.progress, computed.status, goalId, userId]
  );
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
                 scheduled_start, scheduled_end, priority, status, goal_id`,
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
  } else if (action.action_type === 'create_goal') {
    const parsed = createGoalActionSchema.parse(action.payload);
    const { status, progress } = computeGoalProgressAndStatus({
      dueDate: parsed.due_date ?? null,
      milestones: [],
      currentProgress: 0,
    });
    const {
      rows: [goal],
    } = await client.query(
      `INSERT INTO goals (user_id, title, description, category, due_date, status, priority, progress)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, title, category, to_char(due_date, 'YYYY-MM-DD') AS due_date, status, priority, progress`,
      [
        userId,
        parsed.title,
        parsed.description ?? null,
        parsed.category ?? null,
        parsed.due_date ?? null,
        status,
        parsed.priority,
        progress,
      ]
    );
    for (const m of parsed.milestones) {
      await client.query(
        `INSERT INTO milestones (user_id, goal_id, title, due_date, completed)
         VALUES ($1, $2, $3, $4, FALSE)`,
        [userId, goal.id, m.title, m.due_date ?? null]
      );
    }
    result = { goal };
  } else if (action.action_type === 'add_milestones') {
    const parsed = addMilestonesActionSchema.parse(action.payload);
    const goalCheck = await client.query(
      'SELECT id FROM goals WHERE id = $1 AND user_id = $2',
      [parsed.goal_id, userId]
    );
    if (goalCheck.rows.length === 0) {
      throw new AppError('Target goal not found', 404);
    }
    const createdMilestones = [];
    for (const m of parsed.milestones) {
      const {
        rows: [ms],
      } = await client.query(
        `INSERT INTO milestones (user_id, goal_id, title, due_date, completed)
         VALUES ($1, $2, $3, $4, FALSE)
         RETURNING id, goal_id, title, to_char(due_date, 'YYYY-MM-DD') AS due_date, completed`,
        [userId, parsed.goal_id, m.title, m.due_date ?? null]
      );
      createdMilestones.push(ms);
    }
    await recomputeGoalInTx(client, userId, parsed.goal_id);
    result = { milestones: createdMilestones };
  } else if (action.action_type === 'update_goal') {
    const parsed = updateGoalActionSchema.parse(action.payload);
    const fields = [];
    const params = [];
    let idx = 1;
    for (const key of ['title', 'description', 'category', 'due_date', 'priority', 'status']) {
      if (key in parsed && parsed[key] !== undefined) {
        fields.push(`${key} = $${idx++}`);
        params.push(parsed[key]);
      }
    }
    if (fields.length > 0) {
      fields.push('updated_at = NOW()');
      params.push(parsed.goal_id, userId);
      const { rows: updated } = await client.query(
        `UPDATE goals SET ${fields.join(', ')} WHERE id = $${idx++} AND user_id = $${idx}
         RETURNING id, title, status, progress`,
        params
      );
      if (updated.length === 0) throw new AppError('Target goal not found', 404);
      result = { goal: updated[0] };
    }
  } else if (action.action_type === 'save_memory') {
    const parsed = saveMemoryActionSchema.parse(action.payload);
    const {
      rows: [memory],
    } = await client.query(
      `INSERT INTO memories (user_id, content, kind, source_note_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, content, kind, source_note_id, created_at`,
      [userId, parsed.content, parsed.kind, parsed.source_note_id ?? null]
    );
    // Trigger background embedding asynchronously if available
    createMemory(userId, { content: parsed.content, kind: parsed.kind }).catch(() => {});
    result = { memory };
  } else if (action.action_type === 'complete_task') {
    const parsed = completeTaskActionSchema.parse(action.payload);
    const { rows: updated } = await client.query(
      `UPDATE tasks
       SET status = 'done', updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING id, title, status`,
      [parsed.task_id, userId]
    );
    if (updated.length === 0) throw new AppError('Target task not found', 404);
    result = { task: updated[0] };
  } else if (action.action_type === 'log_habit') {
    const parsed = logHabitActionSchema.parse(action.payload);
    const habitCheck = await client.query(
      'SELECT id FROM habits WHERE id = $1 AND user_id = $2',
      [parsed.habit_id, userId]
    );
    if (habitCheck.rows.length === 0) throw new AppError('Target habit not found', 404);
    const logDate = parsed.date ?? new Date().toISOString().slice(0, 10);
    const {
      rows: [log],
    } = await client.query(
      `INSERT INTO habit_logs (user_id, habit_id, log_date, completed)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (habit_id, log_date)
       DO UPDATE SET completed = TRUE, updated_at = NOW()
       RETURNING id, habit_id, to_char(log_date, 'YYYY-MM-DD') AS log_date, completed`,
      [userId, parsed.habit_id, logDate]
    );
    result = { habit_log: log };
  } else if (action.action_type === 'save_note') {
    const parsed = saveNoteActionSchema.parse(action.payload);
    const {
      rows: [note],
    } = await client.query(
      `INSERT INTO notes (user_id, title, content, tags, pinned, source_type)
       VALUES ($1, $2, $3, $4::text[], FALSE, 'note')
       RETURNING id, title, content, tags, created_at`,
      [userId, parsed.title, parsed.content, parsed.tags]
    );
    result = { note };
  } else {
    throw new AppError(`Unsupported action type: ${action.action_type}`, 400);
  }

  const {
    rows: [appliedAction],
  } = await client.query(
    `UPDATE agent_actions
     SET status = 'applied', resolved_at = NOW(), updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, agent_name, action_type, summary, conversation_id, payload, status, source, created_at, resolved_at`,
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
  const dailyCap = Number(process.env.AGENT_DAILY_CAP) || 50;
  const { rows: countRows } = await query(
    `SELECT COUNT(*)::int AS count
     FROM chat_messages
     WHERE user_id = $1 AND role = 'user' AND created_at >= CURRENT_DATE`,
    [userId]
  );
  if ((countRows[0]?.count ?? 0) >= dailyCap) {
    throw new AppError(
      `Daily AI assistant limit (${dailyCap} messages) reached. Please try again tomorrow.`,
      429
    );
  }

  await query(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'user', $2)`,
    [userId, message]
  );

  const { rows: historyRows } = await query(
    `SELECT role, content
     FROM chat_messages
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 20`,
    [userId]
  );
  const history = historyRows.reverse().slice(0, -1);

  const internalToken = mintInternalToken(userId);
  const conversationId = crypto.randomUUID();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55000);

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

  const reply = aiData.reply || 'Done.';
  await query(
    `INSERT INTO chat_messages (user_id, role, content) VALUES ($1, 'assistant', $2)`,
    [userId, reply]
  );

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
    structured_review: aiData.structured_review ?? null,
    conversation_id: conversationId,
  };
}

export async function getMorningBriefing(userId, forceRefresh = false) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const cacheKey = `${userId}:${todayStr}`;

  if (!forceRefresh && briefingCache.has(cacheKey)) {
    return briefingCache.get(cacheKey);
  }

  const summary = await getDashboardSummary(userId);
  const pendingToday = summary.todayTasks.filter((t) => t.status !== 'done');
  const highPriorityToday = pendingToday.filter(
    (t) => t.priority === 'high' || t.priority === 'critical'
  );
  const atRiskGoal = summary.goals.find((g) => g.status === 'at_risk');

  // Try AI-generated briefing first; fall back cleanly if AI key/service unavailable
  try {
    const internalToken = mintInternalToken(userId);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(`${AI_SERVICE_URL}/agent/briefing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Secret': AI_SERVICE_SECRET,
      },
      body: JSON.stringify({
        user_id: userId,
        internal_token: internalToken,
        conversation_id: `briefing-${todayStr}`,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const aiData = await res.json();
      const actionIds = Array.isArray(aiData.proposed_action_ids)
        ? aiData.proposed_action_ids
        : [];
      let actions = [];
      if (actionIds.length > 0) {
        const { rows } = await query(
          `SELECT id, user_id, agent_name, action_type, summary, conversation_id,
                  payload, status, created_at, resolved_at
           FROM agent_actions
           WHERE user_id = $1 AND id = ANY($2::uuid[])`,
          [userId, actionIds]
        );
        actions = rows;
      }

      const payload = {
        date: todayStr,
        bullets: aiData.bullets || [],
        actions,
        trace: aiData.trace || [],
        source: 'ai',
      };
      briefingCache.set(cacheKey, payload);
      return payload;
    }
  } catch {
    // Fall back to deterministic briefing below
  }

  const bullets = [
    {
      id: 'b1',
      text: `${highPriorityToday.length} high-priority deadline${
        highPriorityToday.length === 1 ? '' : 's'
      } today`,
      tone: 'coral',
    },
    {
      id: 'b2',
      text: `${pendingToday.length} pending task${
        pendingToday.length === 1 ? '' : 's'
      } remaining today`,
      tone: 'blue',
    },
    {
      id: 'b3',
      text: `Habit streak at ${summary.habitSummary.streakDays} days (${summary.habitSummary.successRate}% rate)`,
      tone: 'teal',
    },
    {
      id: 'b4',
      text: atRiskGoal
        ? `Goal "${atRiskGoal.title}" is at risk (${atRiskGoal.progress}%)`
        : `${summary.goals.length} active goals progressing on track`,
      tone: 'purple',
    },
  ];

  const pendingActions = await listActions(userId, 'pending');
  const payload = {
    date: todayStr,
    bullets,
    actions: pendingActions.slice(0, 5),
    trace: [{ node: 'Briefing Summary', duration_ms: 5, status: 'ok' }],
    source: 'fallback',
  };
  briefingCache.set(cacheKey, payload);
  return payload;
}
