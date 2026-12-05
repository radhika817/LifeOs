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

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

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

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`LifeOS server running on http://localhost:${PORT}`);
});
