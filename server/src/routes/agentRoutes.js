import { Router } from 'express';
import {
  getAgentActions,
  getAgentBriefing,
  getAgentChatHistory,
  postAgentChat,
  postConfirmAction,
  postConfirmAllActions,
  postRejectAction,
} from '../controllers/agentController.js';
import { requireAuth } from '../middleware/auth.js';
import { agentLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

router.get('/briefing', getAgentBriefing);
router.post('/chat', agentLimiter, postAgentChat);
router.get('/chat/history', getAgentChatHistory);
router.get('/actions', getAgentActions);
router.post('/actions/confirm-all', postConfirmAllActions);
router.post('/actions/:id/confirm', postConfirmAction);
router.post('/actions/:id/reject', postRejectAction);

export default router;

