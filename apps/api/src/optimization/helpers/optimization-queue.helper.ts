import type { Job, Queue } from 'bullmq';

export function buildQueueStatus(counts: {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}) {
  return {
    ...counts,
    total:
      counts.waiting +
      counts.active +
      counts.completed +
      counts.failed +
      counts.delayed,
  };
}

export async function mapActiveOptimizationJob(job: Job) {
  return {
    id: job.id,
    name: job.name,
    data: job.data,
    progress: await job.progress,
    state: await job.getState(),
    timestamp: job.timestamp,
  };
}

export async function getOptimizationQueueStatus(queue: Queue) {
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getCompletedCount(),
    queue.getFailedCount(),
    queue.getDelayedCount(),
  ]);

  return buildQueueStatus({ waiting, active, completed, failed, delayed });
}
