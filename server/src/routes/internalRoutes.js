import { Router } from 'express';
import { postInternalCreateAction } from '../controllers/agentController.js';
import { getDashboard } from '../controllers/dashboardController.js';
import { getGoals } from '../controllers/goalController.js';
import { getHabits } from '../controllers/habitController.js';
import { getTasks } from '../controllers/taskController.js';
import { requireInternalToken } from '../middleware/auth.js';

const router = Router();

router.use(requireInternalToken);

router.get('/tasks', getTasks);
router.get('/goals', getGoals);
router.get('/habits', getHabits);
router.get('/dashboard', getDashboard);
router.post('/agent-actions', postInternalCreateAction);

export default router;

