import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireApiToken } from '../middleware/auth.js';
import { mcpTokenLimiter } from '../middleware/rateLimiter.js';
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

const router = Router();

const readAuth = [requireApiToken('read'), mcpTokenLimiter];
const proposeAuth = [requireApiToken('propose'), mcpTokenLimiter];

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

// --- READ ROUTES (scope: "read") ---

router.get(
  '/today-summary',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const summary = await getDashboardSummary(req.user.id);
    const habits = await listHabits(req.user.id);
    res.json({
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
    const q = z
      .object({
        date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        status: z.enum(['todo', 'in_progress', 'done']).optional(),
        category: z.enum(['work', 'health', 'study', 'family', 'other']).optional(),
        limit: z.coerce.number().int().min(1).max(50).optional().default(25),
      })
      .parse(req.query);

    let tasks = await listTasks(req.user.id, {
      status: q.status,
      category: q.category,
    });

    if (q.date_from) {
      tasks = tasks.filter((t) => t.due_date && t.due_date >= q.date_from);
    }
    if (q.date_to) {
      tasks = tasks.filter((t) => t.due_date && t.due_date <= q.date_to);
    }

    res.json({
      tasks: tasks.slice(0, q.limit),
      total: tasks.length,
      truncated: tasks.length > q.limit,
    });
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
    res.json({ goals: goals.slice(0, 30) });
  })
);

router.get(
  '/habits',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const habits = await listHabits(req.user.id);
    res.json({ habits: habits.slice(0, 30) });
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
    res.json({ mode, results: sliced });
  })
);

router.get(
  '/notes/:id',
  ...readAuth,
  asyncHandler(async (req, res) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const { rows } = await query(
      `SELECT id, title, content, tags, pinned, source_type, source_url, created_at, updated_at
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
    res.json({ memories: memories.slice(0, 40) });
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
    res.json({ actions });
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

    const logDate = body.date ?? new Date().toISOString().slice(0, 10);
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

