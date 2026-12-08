import { Queue } from 'bullmq';
import { createRedisConnection } from './redis.js';

export const QUEUE_NAME = 'lifeos-jobs';

let sharedConnection = null;
let sharedQueue = null;

export function getJobsQueue() {
  if (!sharedQueue) {
    sharedConnection = createRedisConnection();
    sharedQueue = new Queue(QUEUE_NAME, {
      connection: sharedConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 200 },
      },
    });
  }
  return sharedQueue;
}

export async function closeJobsQueue() {
  if (sharedQueue) {
    await sharedQueue.close();
    sharedQueue = null;
  }
  if (sharedConnection) {
    await sharedConnection.quit();
    sharedConnection = null;
  }
}

