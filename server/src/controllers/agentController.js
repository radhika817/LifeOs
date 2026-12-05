import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  confirmAction,
  confirmAllActions,
  createPendingAction,
  getChatHistory,
  getMorningBriefing,
  listActions,
  rejectAction,
  runAgentChat,
} from '../services/agentService.js';

const chatBodySchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(4000),
});

const confirmAllSchema = z.object({
  action_ids: z.array(z.string().uuid()).min(1, 'At least one action_id is required'),
});

const internalCreateActionSchema = z.object({
  agent_name: z.string().trim().min(1),
  action_type: z.enum([
    'create_task',
    'update_task',
    'reschedule_tasks',
    'delete_task',
    'create_goal',
    'add_milestones',
    'update_goal',
    'save_memory',
  ]),
  summary: z.string().max(500).nullable().optional(),
  conversation_id: z.string().max(100).nullable().optional(),
  payload: z.record(z.unknown()),
});

export const getAgentBriefing = asyncHandler(async (req, res) => {
  const refresh = req.query.refresh === 'true';
  const briefing = await getMorningBriefing(req.user.id, refresh);
  res.json(briefing);
});

export const postAgentChat = asyncHandler(async (req, res) => {
  const { message } = chatBodySchema.parse(req.body);
  const result = await runAgentChat(req.user.id, message);
  res.json(result);
});

export const getAgentChatHistory = asyncHandler(async (req, res) => {
  const messages = await getChatHistory(req.user.id);
  res.json({ messages });
});

export const getAgentActions = asyncHandler(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const actions = await listActions(req.user.id, status);
  res.json({ actions });
});

export const postConfirmAction = asyncHandler(async (req, res) => {
  const outcome = await confirmAction(req.user.id, req.params.id);
  res.json(outcome);
});

export const postRejectAction = asyncHandler(async (req, res) => {
  const action = await rejectAction(req.user.id, req.params.id);
  res.json({ action });
});

export const postConfirmAllActions = asyncHandler(async (req, res) => {
  const { action_ids } = confirmAllSchema.parse(req.body);
  const outcomes = await confirmAllActions(req.user.id, action_ids);
  res.json({ outcomes });
});

export const postInternalCreateAction = asyncHandler(async (req, res) => {
  const data = internalCreateActionSchema.parse(req.body);
  const action = await createPendingAction(req.user.id, data);
  res.status(201).json({ action });
});

