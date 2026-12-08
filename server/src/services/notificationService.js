import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

/**
 * Create a notification idempotently using (user_id, dedupe_key).
 * Returns the created row, or null if a notification with the same dedupe_key already exists.
 */
export async function createNotificationIdempotent(
  { userId, type, title, body = '', link = null, dedupeKey },
  queryFn = query
) {
  const { rows } = await queryFn(
    `INSERT INTO notifications (user_id, type, title, body, link, dedupe_key)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id, dedupe_key) DO NOTHING
     RETURNING id, user_id, type, title, body, link, read_at, dedupe_key, created_at`,
    [userId, type, title, body, link, dedupeKey]
  );

  return rows[0] ?? null;
}

export async function listNotifications(
  userId,
  { unread = false, limit = 20, offset = 0 } = {}
) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const safeOffset = Math.max(0, Number(offset) || 0);

  const conditions = ['user_id = $1'];
  if (unread) {
    conditions.push('read_at IS NULL');
  }

  const { rows } = await query(
    `SELECT id, user_id, type, title, body, link, read_at, dedupe_key, created_at
     FROM notifications
     WHERE ${conditions.join(' AND ')}
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, safeLimit, safeOffset]
  );

  return rows;
}

export async function getUnreadCount(userId) {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count
     FROM notifications
     WHERE user_id = $1 AND read_at IS NULL`,
    [userId]
  );
  return rows[0]?.count ?? 0;
}

export async function markNotificationRead(userId, notificationId) {
  const { rows } = await query(
    `UPDATE notifications
     SET read_at = COALESCE(read_at, NOW()), updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, type, title, body, link, read_at, created_at`,
    [notificationId, userId]
  );

  if (rows.length === 0) {
    throw new AppError('Notification not found', 404);
  }
  return rows[0];
}

export async function markAllNotificationsRead(userId) {
  await query(
    `UPDATE notifications
     SET read_at = NOW(), updated_at = NOW()
     WHERE user_id = $1 AND read_at IS NULL`,
    [userId]
  );
}

export async function deleteNotification(userId, notificationId) {
  const { rowCount } = await query(
    'DELETE FROM notifications WHERE id = $1 AND user_id = $2',
    [notificationId, userId]
  );
  if (rowCount === 0) {
    throw new AppError('Notification not found', 404);
  }
}

