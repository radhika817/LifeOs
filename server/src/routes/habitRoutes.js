import { Router } from 'express';
import {
  getHabits,
  patchHabit,
  postHabit,
  postHabitLog,
  removeHabit,
} from '../controllers/habitController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createHabitSchema,
  logHabitSchema,
  updateHabitSchema,
} from '../validators/habits.js';

const router = Router();

router.use(requireAuth);

router.get('/', getHabits);
router.post('/', validate(createHabitSchema), postHabit);
router.patch('/:id', validate(updateHabitSchema), patchHabit);
router.delete('/:id', removeHabit);
router.post('/:id/log', validate(logHabitSchema), postHabitLog);

export default router;

