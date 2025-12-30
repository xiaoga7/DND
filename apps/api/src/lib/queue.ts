import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { processGenerationJob } from './generation-worker.js';

// Redis connection
const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
});

// Create queue
export const generationQueue = new Queue('generations', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  },
});

// Create worker
export const generationWorker = new Worker(
  'generations',
  async (job) => {
    return await processGenerationJob(job);
  },
  {
    connection,
    concurrency: 2, // Process 2 jobs at a time
  }
);

// Worker event handlers
generationWorker.on('completed', (job) => {
  console.log(`✅ Generation job ${job.id} completed`);
});

generationWorker.on('failed', (job, err) => {
  console.error(`❌ Generation job ${job?.id} failed:`, err);
});

generationWorker.on('error', (err) => {
  console.error('Worker error:', err);
});

