import { Router } from 'express';
import {
  getMemories,
  postMemory,
  removeMemory,
} from '../controllers/memoryController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createMemorySchema } from '../validators/memories.js';

const router = Router();

router.use(requireAuth);

router.get('/', getMemories);
router.post('/', validate(createMemorySchema), postMemory);
router.delete('/:id', removeMemory);

export default router;

