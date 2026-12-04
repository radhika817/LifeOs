import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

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

