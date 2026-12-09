import { Router } from 'express';
import {
  getNotes,
  getNotesSearch,
  patchNote,
  postNote,
  postNoteFromUrl,
  removeNote,
} from '../controllers/noteController.js';
import { requireAuth } from '../middleware/auth.js';
import { searchLimiter, urlFetchLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  createNoteSchema,
  fromUrlSchema,
  listNotesQuerySchema,
  updateNoteSchema,
} from '../validators/notes.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate(listNotesQuerySchema, 'query'), getNotes);
router.get('/search', searchLimiter, getNotesSearch);
router.post('/', validate(createNoteSchema), postNote);
router.post('/from-url', urlFetchLimiter, validate(fromUrlSchema), postNoteFromUrl);
router.patch('/:id', validate(updateNoteSchema), patchNote);
router.delete('/:id', removeNote);

export default router;

