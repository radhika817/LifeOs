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

const REDACTED_KEYS = new Set([
  'token',
  'secret',
  'password',
  'authorization',
  'api_key',
  'content',
  'notes',
]);

export function redactInputSummary(input) {
  if (!input || typeof input !== 'object') return null;
  const sanitized = {};
  for (const [k, v] of Object.entries(input)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      sanitized[k] = '[redacted]';
    } else if (typeof v === 'string') {
      sanitized[k] = v.replace(/lifeos_[A-Za-z0-9_-]{8,}/g, 'lifeos_[redacted]').slice(0, 120);
    } else if (Array.isArray(v)) {
      sanitized[k] = `[array(${v.length})]`;
    } else {
      sanitized[k] = v;
    }
  }
  const str = JSON.stringify(sanitized);
  return str.length > 500 ? `${str.slice(0, 497)}...` : str;
}

export async function recordMcpAuditLog({
  userId,
  tokenId = null,
  toolName,
  scopeUsed,
  status,
  durationMs = 0,
  inputSummary = null,
}) {
  if (!userId) return;
  try {
    await query(
      `INSERT INTO mcp_audit_log (user_id, token_id, tool_name, scope_used, status, duration_ms, input_summary)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        userId,
        tokenId,
        String(toolName || 'unknown').slice(0, 100),
        String(scopeUsed || 'read').slice(0, 32),
        status,
        Math.max(0, Math.round(durationMs)),
        inputSummary ? String(inputSummary).slice(0, 500) : null,
      ]
    );
  } catch {
    // Audit logging must never crash the request path
  }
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

  return { token: { ...token, calls_today: 0 }, rawToken };
}

export async function listApiTokens(userId) {
  const { rows } = await query(
    `SELECT t.id, t.name, t.prefix, t.scopes, t.last_used_at, t.expires_at, t.revoked_at, t.created_at,
            (
              SELECT COUNT(*)::int
              FROM mcp_audit_log l
              WHERE l.token_id = t.id AND l.created_at >= date_trunc('day', NOW())
            ) AS calls_today
     FROM api_tokens t
     WHERE t.user_id = $1
     ORDER BY t.created_at DESC`,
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

export async function getTokenActivity(userId, tokenId, { limit = 50, offset = 0 } = {}) {
  const { rows: tokens } = await query(
    `SELECT id, name, prefix, last_used_at,
            (
              SELECT COUNT(*)::int
              FROM mcp_audit_log l
              WHERE l.token_id = api_tokens.id AND l.created_at >= date_trunc('day', NOW())
            ) AS calls_today
     FROM api_tokens
     WHERE id = $1 AND user_id = $2`,
    [tokenId, userId]
  );
  if (tokens.length === 0) {
    throw new AppError('API token not found', 404);
  }

  const { rows: activity } = await query(
    `SELECT id, tool_name, scope_used, status, duration_ms, input_summary, created_at
     FROM mcp_audit_log
     WHERE token_id = $1 AND user_id = $2
     ORDER BY created_at DESC
     LIMIT $3 OFFSET $4`,
    [tokenId, userId, limit, offset]
  );

  return { token: tokens[0], activity, calls_today: tokens[0].calls_today ?? 0 };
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
            t.expires_at, t.revoked_at, u.email, u.name AS user_name, u.plan,
            COALESCE(s.mcp_enabled, TRUE) AS mcp_enabled
     FROM api_tokens t
     JOIN users u ON u.id = t.user_id
     LEFT JOIN user_settings s ON s.user_id = t.user_id
     WHERE t.token_hash = $1`,
    [tokenHash]
  );

  if (rows.length === 0) {
    throw new AppError('Invalid API token', 401);
  }

  const row = rows[0];
  const auditContext = { userId: row.user_id, tokenId: row.token_id };
  if (row.mcp_enabled === false) {
    const err = new AppError('MCP access is disabled in LifeOS Settings', 403);
    err.auditContext = auditContext;
    throw err;
  }
  if (row.revoked_at) {
    const err = new AppError('API token has been revoked', 401);
    err.auditContext = auditContext;
    throw err;
  }
  if (row.expires_at && new Date(row.expires_at) <= now) {
    const err = new AppError('API token has expired', 401);
    err.auditContext = auditContext;
    throw err;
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
