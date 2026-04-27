import { QueueEvents } from 'bullmq';

export function createOptimizationQueueEvents() {
  return new QueueEvents('optimization', {
    connection: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
    },
  });
}
