import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireApiToken } from '../middleware/auth.js';
import { mcpProposeLimiter, mcpTokenLimiter } from '../middleware/rateLimiter.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getDashboardSummary } from '../services/dashboardService.js';
import { listTasks } from '../services/taskService.js';
import { listGoals } from '../services/goalService.js';
import { listHabits } from '../services/habitService.js';
import { searchNotes } from '../services/noteService.js';
import { listMemories } from '../services/memoryService.js';
import { getAnalytics } from '../services/analyticsService.js';
import { createPendingAction, getMorningBriefing, listActions } from '../services/agentService.js';
import { logMcpAudit, sanitizeInputSummary } from '../services/mcpAuditService.js';
import { getFreeTimeForUser } from '../services/mcpScheduleService.js';
import { addDaysToDateStr, getLocalTimeParts } from '../jobs/timezone.js';
import { getUserSettings } from '../services/settingsService.js';

const router = Router();

function resolveToolMeta(method, path) {
  if (path === '/whoami') return { toolName: 'whoami', scopeUsed: 'read' };
  if (path === '/today-summary') return { toolName: 'get_today_summary', scopeUsed: 'read' };
  if (path === '/tasks') return { toolName: 'list_tasks', scopeUsed: 'read' };
  if (path === '/goals') return { toolName: 'list_goals', scopeUsed: 'read' };
  if (path === '/habits') return { toolName: 'list_habits', scopeUsed: 'read' };
  if (path === '/notes/search') return { toolName: 'search_notes', scopeUsed: 'read' };
  if (path.startsWith('/notes/')) return { toolName: 'get_note', scopeUsed: 'read' };
  if (path === '/memories') return { toolName: 'list_memories', scopeUsed: 'read' };
  if (path === '/analytics') return { toolName: 'get_analytics', scopeUsed: 'read' };
  if (path === '/briefing') return { toolName: 'get_briefing', scopeUsed: 'read' };
  if (path === '/actions') return { toolName: 'list_pending_actions', scopeUsed: 'read' };
  if (path === '/free-time') return { toolName: 'get_free_time', scopeUsed: 'read' };
  if (path === '/propose/create-task') return { toolName: 'propose_create_task', scopeUsed: 'propose' };
  if (path === '/propose/update-task') return { toolName: 'propose_update_task', scopeUsed: 'propose' };
  if (path === '/propose/reschedule-tasks') return { toolName: 'propose_reschedule_tasks', scopeUsed: 'propose' };
  if (path === '/propose/complete-task') return { toolName: 'propose_complete_task', scopeUsed: 'propose' };
  if (path === '/propose/create-goal') return { toolName: 'propose_create_goal', scopeUsed: 'propose' };
  if (path === '/propose/log-habit') return { toolName: 'propose_log_habit', scopeUsed: 'propose' };
  if (path === '/propose/save-note') return { toolName: 'propose_save_note', scopeUsed: 'propose' };
  if (path === '/propose/save-memory') return { toolName: 'propose_save_memory', scopeUsed: 'propose' };
  return {
    toolName: `${method}:${path}`,
    scopeUsed: path.startsWith('/propose/') ? 'propose' : 'read',
  };
}

// Audit every /api/mcp/* call on finish
router.use((req, res, next) => {
  const start = Date.now();
  const { toolName, scopeUsed } = resolveToolMeta(req.method, req.path);

  res.on('finish', () => {
    const userId = req.user?.id || req.mcpAuditContext?.userId || null;
    const tokenId = req.apiToken?.id || req.mcpAuditContext?.tokenId || null;
    const status =
      res.statusCode < 400
        ? 'ok'
        : [401, 403, 429].includes(res.statusCode)
          ? 'denied'
          : 'error';
    const inputSummary = sanitizeInputSummary(req.query, req.body);

    logMcpAudit({
      userId,
      tokenId,
      toolName,
      scopeUsed,
      status,
      durationMs: Date.now() - start,
      inputSummary,
    }).catch((err) => {
      console.error('[mcp-audit] Failed to write audit log:', err.message);
    });
  });

  next();
});

const enforcePendingProposalCap = asyncHandler(async (req, _res, next) => {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count
     FROM agent_actions
     WHERE user_id = $1 AND source = 'mcp' AND status = 'pending'`,
    [req.user.id]
  );
  if ((rows[0]?.count ?? 0) >= 50) {
    throw new AppError(
      'Pending MCP proposal limit (50) reached. Please confirm or reject existing proposals in LifeOS before creating new ones.',
      429
    );
  }
  next();
});

const readAuth = [requireApiToken('read'), mcpTokenLimiter];
const proposeAuth = [
  requireApiToken('propose'),
  mcpTokenLimiter,
  mcpProposeLimiter,
  enforcePendingProposalCap,
];

function wrapMcpProposal(action) {
  return {
    action_id: action.id,
    action_type: action.action_type,
    summary: action.summary,
    status: action.status,
    source: action.source,
    message: 'Proposed. Awaiting confirmation in LifeOS.',
  };
}

function resolveDateFilter(val, todayStr, tomorrowStr) {
  if (!val) return undefined;
  if (val === 'today') return todayStr;
  if (val === 'tomorrow') return tomorrowStr;
  return val;
}

// --- IDENTITY / HEALTH (scope: "read") ---

router.get(
  '/whoami',
  ...readAuth,
  asyncHandler(async (req, res) => {
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        name: req.user.name,
        timezone: req.user.timezone || 'Asia/Kolkata',
      },
      token: req.apiToken,
      mcp_enabled: true,
    });
  })
);

// --- READ ROUTES (scope: "read") ---

router.get(
  '/today-summary',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const settings = await getUserSettings(req.user.id);
    const timezone = settings.timezone || 'Asia/Kolkata';
    const todayStr = getLocalTimeParts(new Date(), timezone).dateStr;
    const summary = await getDashboardSummary(req.user.id);
    const habits = await listHabits(req.user.id);
    res.json({
      date: todayStr,
      timezone,
      today_tasks: summary.todayTasks.slice(0, 25),
      tomorrow_count: summary.tomorrowTasks.length,
      top_goals: summary.goals.slice(0, 10),
      habits: habits.slice(0, 20).map((h) => ({
        id: h.id,
        name: h.name,
        todayDone: h.todayDone,
        currentStreak: h.currentStreak,
        longestStreak: h.longestStreak,
      })),
    });
  })
);

router.get(
  '/tasks',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const dateOrKeyword = z
      .string()
      .refine((v) => v === 'today' || v === 'tomorrow' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Expected YYYY-MM-DD, "today", or "tomorrow"');

    const q = z
      .object({
        date_from: dateOrKeyword.optional(),
        date_to: dateOrKeyword.optional(),
        status: z.enum(['todo', 'in_progress', 'done']).optional(),
        category: z.enum(['work', 'health', 'study', 'family', 'other']).optional(),
        limit: z.coerce.number().int().min(1).max(50).optional().default(25),
      })
      .parse(req.query);

    const settings = await getUserSettings(req.user.id);
    const timezone = settings.timezone || 'Asia/Kolkata';
    const todayStr = getLocalTimeParts(new Date(), timezone).dateStr;
    const tomorrowStr = addDaysToDateStr(todayStr, 1);

    const dateFrom = resolveDateFilter(q.date_from, todayStr, tomorrowStr);
    const dateTo = resolveDateFilter(q.date_to, todayStr, tomorrowStr);

    let tasks = await listTasks(req.user.id, {
      status: q.status,
      category: q.category,
    });

    if (dateFrom) {
      tasks = tasks.filter((t) => t.due_date && t.due_date >= dateFrom);
    }
    if (dateTo) {
      tasks = tasks.filter((t) => t.due_date && t.due_date <= dateTo);
    }

    res.json({
      timezone,
      today: todayStr,
      tomorrow: tomorrowStr,
      tasks: tasks.slice(0, q.limit),
      total: tasks.length,
      truncated: tasks.length > q.limit,
    });
  })
);

router.get(
  '/free-time',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const q = z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        min_minutes: z.coerce.number().int().min(5).max(480).optional().default(30),
      })
      .parse(req.query);

    const result = await getFreeTimeForUser(req.user.id, {
      date: q.date,
      minMinutes: q.min_minutes,
    });
    res.json(result);
  })
);

router.get(
  '/goals',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const q = z
      .object({
        status: z.enum(['active', 'completed', 'at_risk']).optional(),
      })
      .parse(req.query);

    let goals = await listGoals(req.user.id);
    if (q.status) {
      goals = goals.filter((g) => g.status === q.status);
    }
    res.json({ goals: goals.slice(0, 30), total: goals.length, truncated: goals.length > 30 });
  })
);

router.get(
  '/habits',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const habits = await listHabits(req.user.id);
    res.json({ habits: habits.slice(0, 30), total: habits.length, truncated: habits.length > 30 });
  })
);

router.get(
  '/notes/search',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const q = z
      .object({
        query: z.string().trim().min(1).max(300),
        limit: z.coerce.number().int().min(1).max(20).optional().default(8),
      })
      .parse(req.query);

    const { mode, results } = await searchNotes(req.user.id, q.query);
    const sliced = results.slice(0, q.limit).map((n) => ({
      id: n.id,
      title: n.title,
      snippet: (n.content || '').slice(0, 280),
      score: n.score ?? null,
      tags: n.tags || [],
    }));
    res.json({ mode, results: sliced, total: results.length, truncated: results.length > q.limit });
  })
);

router.get(
  '/notes/:id',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { rows } = await query(
      `SELECT id, title, content, tags, pinned, source_url, created_at, updated_at
       FROM notes
       WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    if (rows.length === 0) {
      throw new AppError('Note not found', 404);
    }
    const note = rows[0];
    const maxLen = 4000;
    const rawContent = note.content || '';
    const truncated = rawContent.length > maxLen;
    res.json({
      note: {
        ...note,
        content: truncated ? rawContent.slice(0, maxLen) : rawContent,
        truncated,
      },
    });
  })
);

router.get(
  '/memories',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const memories = await listMemories(req.user.id);
    res.json({ memories: memories.slice(0, 40), total: memories.length, truncated: memories.length > 40 });
  })
);

router.get(
  '/analytics',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const q = z
      .object({
        range: z.enum(['week', 'month']).optional().default('week'),
      })
      .parse(req.query);
    const analytics = await getAnalytics(req.user.id, q.range);
    res.json(analytics);
  })
);

router.get(
  '/briefing',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const briefing = await getMorningBriefing(req.user.id, false);
    res.json(briefing);
  })
);

router.get(
  '/actions',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const actions = await listActions(req.user.id, 'pending');
    res.json({
      actions: actions.slice(0, 50),
      total: actions.length,
      truncated: actions.length > 50,
    });
  })
);

// --- PROPOSE ROUTES (scope: "propose") ---

router.post(
  '/propose/create-task',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(250),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        scheduled_start: z.string().nullable().optional(),
        scheduled_end: z.string().nullable().optional(),
        category: z.enum(['work', 'health', 'study', 'family', 'other']).optional().default('other'),
        priority: z.enum(['low', 'medium', 'high', 'critical']).optional().default('medium'),
        notes: z.string().max(5000).nullable().optional(),
        goal_id: z.string().uuid().nullable().optional(),
      })
      .parse(req.body);

    const summary = `Create task "${body.title}"${body.due_date ? ` for ${body.due_date}` : ''}`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'create_task',
      summary,
      payload: body,
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/update-task',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        id: z.string().uuid(),
        fields: z
          .object({
            title: z.string().trim().min(1).max(250).optional(),
            notes: z.string().max(5000).nullable().optional(),
            category: z.enum(['work', 'health', 'study', 'family', 'other']).optional(),
            due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
            scheduled_start: z.string().nullable().optional(),
            scheduled_end: z.string().nullable().optional(),
            priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
            status: z.enum(['todo', 'in_progress', 'done']).optional(),
          })
          .refine((obj) => Object.keys(obj).length > 0, 'At least one field to update is required'),
      })
      .parse(req.body);

    const { rows } = await query('SELECT id, title FROM tasks WHERE id = $1 AND user_id = $2', [
      body.id,
      req.user.id,
    ]);
    if (rows.length === 0) throw new AppError('Task not found', 404);

    const summary = `Update task "${rows[0].title}"`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'update_task',
      summary,
      payload: { task_id: body.id, ...body.fields },
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/reschedule-tasks',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        items: z
          .array(
            z.object({
              task_id: z.string().uuid(),
              due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
              scheduled_start: z.string().nullable().optional(),
              scheduled_end: z.string().nullable().optional(),
            })
          )
          .min(1)
          .max(20),
      })
      .parse(req.body);

    const summary = `Reschedule ${body.items.length} task${body.items.length === 1 ? '' : 's'}`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'reschedule_tasks',
      summary,
      payload: body,
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/complete-task',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z.object({ id: z.string().uuid() }).parse(req.body);
    const { rows } = await query('SELECT id, title FROM tasks WHERE id = $1 AND user_id = $2', [
      body.id,
      req.user.id,
    ]);
    if (rows.length === 0) throw new AppError('Task not found', 404);

    const summary = `Mark task "${rows[0].title}" as completed`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'complete_task',
      summary,
      payload: { task_id: body.id },
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/create-goal',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(200),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
        milestones: z
          .array(
            z.object({
              title: z.string().trim().min(1).max(200),
              due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
            })
          )
          .max(12)
          .optional()
          .default([]),
      })
      .parse(req.body);

    const summary = `Create goal "${body.title}"${
      body.milestones.length > 0 ? ` with ${body.milestones.length} milestones` : ''
    }`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'create_goal',
      summary,
      payload: body,
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/log-habit',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        habit_id: z.string().uuid(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      })
      .parse(req.body);

    const { rows } = await query('SELECT id, name FROM habits WHERE id = $1 AND user_id = $2', [
      body.habit_id,
      req.user.id,
    ]);
    if (rows.length === 0) throw new AppError('Habit not found', 404);

    const timezone = req.user.timezone || 'Asia/Kolkata';
    const logDate = body.date ?? getLocalTimeParts(new Date(), timezone).dateStr;
    const summary = `Log habit "${rows[0].name}" for ${logDate}`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'log_habit',
      summary,
      payload: { habit_id: body.habit_id, date: logDate },
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/save-note',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(250),
        content: z.string().max(20000).optional().default(''),
        tags: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
      })
      .parse(req.body);

    const summary = `Save note "${body.title}"`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'save_note',
      summary,
      payload: body,
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

router.post(
  '/propose/save-memory',
  ...proposeAuth,
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        content: z.string().trim().min(1).max(2000),
        kind: z.enum(['fact', 'preference', 'context']).optional().default('fact'),
      })
      .parse(req.body);

    const summary = `Remember (${body.kind}): "${body.content.slice(0, 80)}"`;
    const action = await createPendingAction(req.user.id, {
      agent_name: 'mcp',
      source: 'mcp',
      action_type: 'save_memory',
      summary,
      payload: body,
    });
    res.status(201).json(wrapMcpProposal(action));
  })
);

export default router;
