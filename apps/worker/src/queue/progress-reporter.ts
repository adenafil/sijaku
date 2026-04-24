import type { Job } from 'bullmq';
import type { ProgressStats } from 'timetable-sa';
import { createIterationBatchWriter, PerformanceCollector } from '../utils/performance/index.js';
import { calculateOptimizationProgress } from './optimization-progress';
import { createRedisClient } from './redis.js';

const SUPPORTED_PROGRESS_PHASES = new Set<ProgressStats['phase']>([
  'initial',
  'phase1',
  'phase15',
  'phase2',
]);

export const progressRedisClient = createRedisClient('optimization-progress');

export function normalizeProgressPhase(phase: string | undefined): ProgressStats['phase'] {
  if (phase && SUPPORTED_PROGRESS_PHASES.has(phase as ProgressStats['phase'])) {
    return phase as ProgressStats['phase'];
  }
  return 'initial';
}

export async function saveProgressToRedis(
  optimizationId: string,
  progress: {
    iteration: number;
    cost: number;
    bestCost: number;
    temperature: number;
    hardViolations: number;
    softViolations: number;
    tabuHits: number;
    tabuSize: number;
    initialCost?: number;
    improvement?: number;
    acceptedMoves?: number;
    rejectedMoves?: number;
    totalReheats?: number;
    convergenceIteration?: number;
    stagnationCount?: number;
    phase?: ProgressStats['phase'];
    timestamp: number;
  }
) {
  try {
    await progressRedisClient.setex(
      `optimization:progress:${optimizationId}`,
      3600,
      JSON.stringify(progress)
    );
    if (progress.iteration % 100 === 0 || progress.iteration === 1) {
      console.log(`💾 Saved progress to Redis: ${optimizationId} - Iteration ${progress.iteration}`);
    }
  } catch (error) {
    console.error('Failed to save progress to Redis:', error);
  }
}

export async function onProgress(
  job: Job,
  batchWriter: ReturnType<typeof createIterationBatchWriter> | null,
  maxIterations: number,
  iteration: number,
  cost: number,
  temperature: number,
  hardViolations: number,
  softViolations: number,
  tabuHits: number,
  performanceCollector: PerformanceCollector | null = null,
  bestCost?: number
) {
  console.log(`[onProgress] Called with iteration: ${iteration}, cost: ${cost.toFixed(2)}`);
  const progress = calculateOptimizationProgress(iteration, maxIterations);
  const startTime = Date.now();

  await job.updateProgress({
    optimizationId: job.id,
    iteration,
    currentCost: cost,
    bestCost: bestCost ?? cost,
    temperature,
    hardViolations,
    softViolations,
    tabuHits,
    progress,
  });

  if (batchWriter) {
    batchWriter.add({
      optimizationId: job.id!,
      iteration,
      cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
    });
  }

  if (performanceCollector) {
    performanceCollector.recordIteration(Date.now() - startTime);
  }

  if (iteration % 10 === 0 || iteration === 1) {
    await saveProgressToRedis(job.id!, {
      iteration,
      cost,
      bestCost: bestCost ?? cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
      tabuSize: 0,
      timestamp: Date.now(),
    });
  }
}
