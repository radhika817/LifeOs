import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const failedLogins = new Map();

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

export async function registerUser({ name, email, password }) {
  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const {
    rows: [user],
  } = await query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email, name, plan, created_at, updated_at`,
    [name, email, passwordHash]
  );

  await query(
    `INSERT INTO user_settings (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [user.id]
  );

  const token = signToken(user.id);
  return { token, user };
}

export async function loginUser({ email, password }) {
  const tracker = failedLogins.get(email);
  if (tracker?.lockedUntil && tracker.lockedUntil > Date.now()) {
    throw new AppError(
      'Too many failed login attempts. Please try again in a few minutes.',
      429
    );
  }

  const {
    rows: [row],
  } = await query(
    `SELECT id, email, name, plan, password_hash, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );

  if (!row) {
    recordFailedLogin(email);
    throw new AppError('Invalid email or password', 401);
  }

  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    recordFailedLogin(email);
    throw new AppError('Invalid email or password', 401);
  }

  failedLogins.delete(email);
  const { password_hash: _removed, ...user } = row;
  const token = signToken(user.id);
  return { token, user };
}

function recordFailedLogin(email) {
  const current = failedLogins.get(email) || { count: 0, lockedUntil: 0 };
  const nextCount = current.count + 1;
  failedLogins.set(email, {
    count: nextCount,
    lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0,
  });
}

