import { Worker } from 'bullmq';
import { pool } from './db/pool.js';
import {
  logJob,
  processCarryOver,
  processMaintenance,
  processMorningBriefing,
  processReminders,
  processWeeklyReview,
  recordJobRun,
  runDispatcher,
} from './jobs/handlers.js';
import { closeJobsQueue, getJobsQueue, QUEUE_NAME } from './jobs/queues.js';
import { createRedisConnection } from './jobs/redis.js';

const workerConnection = createRedisConnection();

async function handleJob(job) {
  const { userId } = job.data || {};
  const now = new Date();

  switch (job.name) {
    case 'dispatcher':
      return recordJobRun('dispatcher', null, () =>
        runDispatcher(now, {
          enqueueFn: (name, data, opts) => getJobsQueue().add(name, data, opts),
        })
      );

    case 'morning-briefing':
      return recordJobRun('morning-briefing', userId, () =>
        processMorningBriefing(userId, now)
      );

    case 'carry-over':
      return recordJobRun('carry-over', userId, () =>
        processCarryOver(userId, now)
      );

    case 'reminders':
      return recordJobRun('reminders', userId, () =>
        processReminders(userId, now)
      );

    case 'weekly-review':
      return recordJobRun('weekly-review', userId, () =>
        processWeeklyReview(userId, now)
      );

    case 'maintenance':
      return recordJobRun('maintenance', null, () => processMaintenance());

    default:
      logJob('warn', 'unknown_job', { name: job.name, id: job.id });
      return null;
  }
}

const worker = new Worker(QUEUE_NAME, handleJob, {
  connection: workerConnection,
  concurrency: 5,
});

worker.on('failed', (job, err) => {
  logJob('error', 'bullmq_job_failed', {
    jobId: job?.id,
    name: job?.name,
    error: err?.message,
  });
});

async function registerRepeatableSchedules() {
  const queue = getJobsQueue();
  await queue.add(
    'dispatcher',
    {},
    {
      repeat: { pattern: '* * * * *' }, // Every minute
      jobId: 'repeat-dispatcher',
    }
  );
  await queue.add(
    'maintenance',
    {},
    {
      repeat: { pattern: '0 3 * * *' }, // Daily at 03:00 UTC
      jobId: 'repeat-maintenance',
    }
  );
  logJob('info', 'worker_started', { queue: QUEUE_NAME });
}

registerRepeatableSchedules().catch((err) => {
  logJob('error', 'worker_init_failed', { error: err.message });
  process.exit(1);
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logJob('info', 'worker_shutting_down', { signal });
  await worker.close();
  await closeJobsQueue();
  await workerConnection.quit();
  await pool.end();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

