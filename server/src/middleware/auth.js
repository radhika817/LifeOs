import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyApiToken } from '../services/tokenService.js';

function getInternalSecret() {
  return process.env.INTERNAL_JWT_SECRET || `${process.env.JWT_SECRET}_internal`;
}

export function mintInternalToken(userId) {
  return jwt.sign(
    { sub: userId, scope: 'agent:internal' },
    getInternalSecret(),
    { expiresIn: '5m' }
  );
}

export function verifyInternalJwt(token) {
  const decoded = jwt.verify(token, getInternalSecret());
  if (decoded?.scope !== 'agent:internal' || !decoded?.sub) {
    throw new Error('Invalid internal token scope');
  }
  return decoded;
}

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401);
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Invalid or expired token', 401);
  }

  if (decoded?.scope === 'agent:internal') {
    throw new AppError('Internal token cannot be used on user endpoints', 401);
  }

  const { rows } = await query(
    `SELECT id, email, name, plan, created_at, updated_at
     FROM users
     WHERE id = $1`,
    [decoded.sub]
  );

  if (rows.length === 0) {
    throw new AppError('User no longer exists', 401);
  }

  req.user = rows[0];
  next();
});

export const requireInternalToken = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Internal token required', 401);
  }

  const token = header.slice('Bearer '.length).trim();
  let decoded;
  try {
    decoded = verifyInternalJwt(token);
  } catch {
    throw new AppError('Invalid, expired, or wrong-scope internal token', 401);
  }

  const { rows } = await query(
    `SELECT id, email, name, plan
     FROM users
     WHERE id = $1`,
    [decoded.sub]
  );

  if (rows.length === 0) {
    throw new AppError('User no longer exists', 401);
  }

  req.user = rows[0];
  next();
});

export function requireApiToken(requiredScope) {
  return asyncHandler(async (req, _res, next) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError('API token required', 401);
    }

    const rawToken = header.slice('Bearer '.length).trim();
    let verified;
    try {
      verified = await verifyApiToken(rawToken);
    } catch (err) {
      if (err?.auditContext) {
        req.mcpAuditContext = err.auditContext;
      }
      throw err;
    }

    const { token, user } = verified;
    req.apiToken = token;
    req.user = user;

    if (requiredScope && !token.scopes.includes(requiredScope)) {
      throw new AppError(`Token lacks '${requiredScope}' scope`, 403);
    }

    next();
  });
}
