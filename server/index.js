import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { query } from './src/db/pool.js';
import { errorHandler } from './src/middleware/errorHandler.js';
import authRoutes from './src/routes/authRoutes.js';
import taskRoutes from './src/routes/taskRoutes.js';
import goalRoutes from './src/routes/goalRoutes.js';
import habitRoutes from './src/routes/habitRoutes.js';
import dashboardRoutes from './src/routes/dashboardRoutes.js';
import analyticsRoutes from './src/routes/analyticsRoutes.js';
import noteRoutes from './src/routes/noteRoutes.js';
import memoryRoutes from './src/routes/memoryRoutes.js';
import agentRoutes from './src/routes/agentRoutes.js';
import internalRoutes from './src/routes/internalRoutes.js';
import notificationRoutes from './src/routes/notificationRoutes.js';
import settingsRoutes from './src/routes/settingsRoutes.js';
import jobsRoutes from './src/routes/jobsRoutes.js';
import tokenRoutes from './src/routes/tokenRoutes.js';
import mcpRoutes from './src/routes/mcpRoutes.js';

dotenv.config();

const jwtSecret = process.env.JWT_SECRET || '';
if (!jwtSecret || (process.env.NODE_ENV === 'production' && jwtSecret.length < 32)) {
  console.error('FATAL: JWT_SECRET must be set (and at least 32 characters in production).');
  process.exit(1);
}

const clientOrigin = process.env.CLIENT_ORIGIN || process.env.CLIENT_URL || 'http://localhost:5173';
const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        connectSrc: ["'self'", clientOrigin],
        imgSrc: ["'self'", 'data:'],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  })
);
app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/health/db', async (_req, res) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    console.error('Database health check failed:', err);
    res.status(500).json({ status: 'error', db: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/memories', memoryRoutes);
app.use('/api/agent', agentRoutes);
app.use('/internal', internalRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/tokens', tokenRoutes);
app.use('/api/mcp', mcpRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`LifeOS server running on http://localhost:${PORT}`);
});
