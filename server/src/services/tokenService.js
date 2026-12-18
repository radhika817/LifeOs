import crypto from 'node:crypto';
import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

export const VALID_TOKEN_SCOPES = ['read', 'propose'];

export function hashApiToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateRawApiToken() {
  return `lifeos_${crypto.randomBytes(32).toString('base64url')}`;
}

export async function createApiToken(userId, { name, scopes = ['read'], expires_at = null }) {
  const rawToken = generateRawApiToken();
  const tokenHash = hashApiToken(rawToken);
  const prefix = rawToken.slice(0, 8);

  const {
    rows: [token],
  } = await query(
    `INSERT INTO api_tokens (user_id, name, token_hash, prefix, scopes, expires_at)
     VALUES ($1, $2, $3, $4, $5::text[], $6)
     RETURNING id, user_id, name, prefix, scopes, last_used_at, expires_at, revoked_at, created_at`,
    [userId, name, tokenHash, prefix, scopes, expires_at]
  );

  return { token, rawToken };
}

export async function listApiTokens(userId) {
  const { rows } = await query(
    `SELECT id, name, prefix, scopes, last_used_at, expires_at, revoked_at, created_at
     FROM api_tokens
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

export async function revokeApiToken(userId, tokenId) {
  const {
    rows: [revoked],
  } = await query(
    `UPDATE api_tokens
     SET revoked_at = COALESCE(revoked_at, NOW())
     WHERE id = $1 AND user_id = $2
     RETURNING id, name, prefix, scopes, last_used_at, expires_at, revoked_at, created_at`,
    [tokenId, userId]
  );
  if (!revoked) {
    throw new AppError('API token not found', 404);
  }
  return revoked;
}

/**
 * Pure verification helper (can also be unit tested with injected queryFn/now).
 */
export async function verifyApiToken(rawToken, { queryFn = query, now = new Date(), updateLastUsed = true } = {}) {
  if (!rawToken || typeof rawToken !== 'string' || !rawToken.startsWith('lifeos_')) {
    throw new AppError('Invalid API token format', 401);
  }

  const tokenHash = hashApiToken(rawToken);
  const { rows } = await queryFn(
    `SELECT t.id AS token_id, t.user_id, t.name, t.prefix, t.scopes,
            t.expires_at, t.revoked_at, u.email, u.name AS user_name, u.plan
     FROM api_tokens t
     JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = $1`,
    [tokenHash]
  );

  if (rows.length === 0) {
    throw new AppError('Invalid API token', 401);
  }

  const row = rows[0];
  if (row.revoked_at) {
    throw new AppError('API token has been revoked', 401);
  }
  if (row.expires_at && new Date(row.expires_at) <= now) {
    throw new AppError('API token has expired', 401);
  }

  if (updateLastUsed) {
    await queryFn('UPDATE api_tokens SET last_used_at = NOW() WHERE id = $1', [row.token_id]);
  }

  return {
    token: {
      id: row.token_id,
      name: row.name,
      prefix: row.prefix,
      scopes: row.scopes || [],
    },
    user: {
      id: row.user_id,
      email: row.email,
      name: row.user_name,
      plan: row.plan,
    },
  };
}

