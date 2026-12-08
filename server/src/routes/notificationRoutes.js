import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const unread = req.query.unread === 'true';
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;
    const notifications = await listNotifications(req.user.id, {
      unread,
      limit,
      offset,
    });
    res.json({ notifications });
  })
);

router.get(
  '/unread-count',
  asyncHandler(async (req, res) => {
    const count = await getUnreadCount(req.user.id);
    res.json({ count });
  })
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    await markAllNotificationsRead(req.user.id);
    res.json({ ok: true });
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const notification = await markNotificationRead(req.user.id, req.params.id);
    res.json({ notification });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await deleteNotification(req.user.id, req.params.id);
    res.status(204).send();
  })
);

export default router;

