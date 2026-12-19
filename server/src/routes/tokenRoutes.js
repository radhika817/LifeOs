import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createApiToken,
  getTokenActivity,
  listApiTokens,
  revokeApiToken,
  VALID_TOKEN_SCOPES,
} from '../services/tokenService.js';

const router = Router();
router.use(requireAuth);

const createTokenSchema = z.object({
  name: z.string().trim().min(1, 'Token name is required').max(100),
  scopes: z
    .array(z.enum(VALID_TOKEN_SCOPES))
    .min(1, 'Select at least one scope')
    .default(['read']),
  expires_at: z.string().datetime().nullable().optional(),
});

const tokenIdSchema = z.object({
  id: z.string().uuid('Invalid token ID'),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const tokens = await listApiTokens(req.user.id);
    res.json({ tokens });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = createTokenSchema.parse(req.body);
    // Deduplicate scopes while preserving order
    const scopes = Array.from(new Set(parsed.scopes));
    const { token, rawToken } = await createApiToken(req.user.id, {
      name: parsed.name,
      scopes,
      expires_at: parsed.expires_at ?? null,
    });
    res.status(201).json({
      token,
      secret: rawToken,
    });
  })
);

router.get(
  '/:id/activity',
  asyncHandler(async (req, res) => {
    const { id } = tokenIdSchema.parse(req.params);
    const { limit, offset } = z
      .object({
        limit: z.coerce.number().int().min(1).max(100).optional().default(50),
        offset: z.coerce.number().int().min(0).optional().default(0),
      })
      .parse(req.query);
    const data = await getTokenActivity(req.user.id, id, { limit, offset });
    res.json(data);
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = tokenIdSchema.parse(req.params);
    const token = await revokeApiToken(req.user.id, id);
    res.json({ token });
  })
);

export default router;

