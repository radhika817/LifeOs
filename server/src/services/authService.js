import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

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

  const passwordHash = await bcrypt.hash(password, 10);
  const {
    rows: [user],
  } = await query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id, email, name, plan, created_at, updated_at`,
    [name, email, passwordHash]
  );

  const token = signToken(user.id);
  return { token, user };
}

export async function loginUser({ email, password }) {
  const {
    rows: [row],
  } = await query(
    `SELECT id, email, name, plan, password_hash, created_at, updated_at
     FROM users
     WHERE email = $1`,
    [email]
  );

  if (!row) {
    throw new AppError('Invalid email or password', 401);
  }

  const valid = await bcrypt.compare(password, row.password_hash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401);
  }

  const { password_hash: _removed, ...user } = row;
  const token = signToken(user.id);
  return { token, user };
}

