import { Router } from 'express';
import {
  getTasks,
  patchTask,
  postTask,
  removeTask,
  toggleTask,
} from '../controllers/taskController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from '../validators/tasks.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listTasksQuerySchema, 'query'), getTasks);
router.post('/', validate(createTaskSchema), postTask);
router.patch('/:id/toggle', toggleTask);
router.patch('/:id', validate(updateTaskSchema), patchTask);
router.delete('/:id', removeTask);

export default router;

