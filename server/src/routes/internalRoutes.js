import { Router } from 'express';
import { postInternalCreateAction } from '../controllers/agentController.js';
import { getAnalyticsSummary } from '../controllers/analyticsController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import { getGoals } from '../controllers/goalController.js';
import { getHabits } from '../controllers/habitController.js';
import {
  getInternalContext,
  getInternalGoalDetail,
  getInternalTasksHistory,
} from '../controllers/internalController.js';
import { getTasks } from '../controllers/taskController.js';
import { requireInternalToken } from '../middleware/auth.js';

const router = Router();

router.use(requireInternalToken);

router.get('/tasks', getTasks);
router.get('/tasks/history', getInternalTasksHistory);
router.get('/goals', getGoals);
router.get('/goals/:id', getInternalGoalDetail);
router.get('/habits', getHabits);
router.get('/dashboard', getDashboard);
router.get('/analytics', getAnalyticsSummary);
router.get('/context', getInternalContext);
router.post('/agent-actions', postInternalCreateAction);

export default router;
