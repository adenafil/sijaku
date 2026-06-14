/**
 * BullMQ worker factory for optimization jobs.
 */

import { Worker } from 'bullmq';
import { getRedisConnectionOptions } from './redis.js';
import { processOptimizationJob } from './job-processor.js';
import { cleanupOldSALogFiles, resolveSALoggingConfig } from './solver-logging.js';

/**
 * Creates the BullMQ queue consumer for optimization jobs and binds worker
 * lifecycle events. Job processing lives in `job-processor.ts`.
 */
export function createOptimizationWorker() {
  console.log('🔄 Creating BullMQ optimization worker...');
  const startupSALogging = resolveSALoggingConfig();

  console.log('🗂️ timetable-sa logging configuration:', {
    output: startupSALogging.output,
    level: startupSALogging.level,
    directory: startupSALogging.directory,
    retentionDays: startupSALogging.retentionDays,
  });
  cleanupOldSALogFiles(
    startupSALogging.directory,
    startupSALogging.retentionDays,
  );

  const worker = new Worker('optimization', processOptimizationJob, {
    connection: getRedisConnectionOptions(),
    concurrency: 1,
    limiter: {
      max: 1,
      duration: 60000,
    },
    lockDuration: 600000,
    maxStalledCount: 1,
    stalledInterval: 60000,
  });

  worker.on('completed', (job) => {
    console.log(`✅ Job ${job.id} completed successfully`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ Job ${job?.id} failed:`, err.message);
  });

  worker.on('progress', (job, progress) => {
    if (typeof progress === 'object') {
      const progressData = progress as { progress?: number; iteration?: number };
      console.log(`📊 Job ${job.id} progress: ${progressData.progress?.toFixed(2)}% (Iteration ${progressData.iteration})`);
    }
  });

  worker.on('error', (err) => {
    console.error('Worker error:', err);
  });

  console.log('✅ Optimization worker started and listening for jobs');

  return worker;
}

export default createOptimizationWorker;
