import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const messages = err.issues.map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    });
    return res.status(400).json({
      error: messages[0] || 'Validation failed',
      details: messages,
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // PostgreSQL invalid UUID syntax
  if (err?.code === '22P02') {
    return res.status(404).json({ error: 'Resource not found' });
  }

  // PostgreSQL unique violation
  if (err?.code === '23505') {
    return res.status(409).json({ error: 'Resource already exists' });
  }

  console.error('Unhandled server error:', err);
  return res.status(500).json({ error: 'Internal server error' });
}

