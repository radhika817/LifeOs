import { Router } from 'express';
import {
  getGoals,
  patchGoal,
  patchMilestone,
  postGoal,
  postMilestone,
  removeGoal,
  removeMilestone,
} from '../controllers/goalController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createGoalSchema,
  createMilestoneSchema,
  updateGoalSchema,
  updateMilestoneSchema,
} from '../validators/goals.js';

const router = Router();

router.use(requireAuth);

router.get('/', getGoals);
router.post('/', validate(createGoalSchema), postGoal);
router.patch('/:id', validate(updateGoalSchema), patchGoal);
router.delete('/:id', removeGoal);

router.post('/:id/milestones', validate(createMilestoneSchema), postMilestone);
router.patch('/:id/milestones/:milestoneId', validate(updateMilestoneSchema), patchMilestone);
router.delete('/:id/milestones/:milestoneId', removeMilestone);

export default router;

