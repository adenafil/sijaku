import {
  OptimizationCompletionEventPayload,
  OptimizationProgressEventPayload,
} from './optimization-gateway.types';

export type OptimizationStatusPayload = {
  optimizationId: string;
  status: 'CANCELLED' | 'COMPLETED' | 'FAILED';
  timestamp: number;
};

/**
 * Builds progress broadcast payloads while treating cancellation worker
 * signals as terminal status changes instead of normal progress updates.
 */
export function buildOptimizationProgressPayload(
  jobId: string,
  data: OptimizationProgressEventPayload,
  timestamp: number,
) {
  if (data?.status === 'CANCELLED' || data?.cancelled === true) {
    return {
      progressPayload: null,
      statusPayload: {
        optimizationId: jobId,
        status: 'CANCELLED' as const,
        timestamp,
      },
    };
  }

  return {
    progressPayload: {
      optimizationId: jobId,
      iteration: data.iteration,
      currentCost: data.currentCost,
      bestCost: data.bestCost ?? data.currentCost,
      temperature: data.temperature,
      hardViolations: data.hardViolations,
      softViolations: data.softViolations,
      tabuHits: data.tabuHits ?? 0,
      tabuSize: data.tabuSize ?? 0,
      progress: data.progress,
      initialCost: data.initialCost ?? 0,
      improvement: data.improvement ?? 0,
      timestamp,
      acceptedMoves: data.acceptedMoves ?? 0,
      rejectedMoves: data.rejectedMoves ?? 0,
      totalReheats: data.totalReheats ?? 0,
      convergenceIteration: data.convergenceIteration ?? 0,
      stagnationCount: data.stagnationCount ?? 0,
      phase: data.phase ?? 'unknown',
    },
    statusPayload: null,
  };
}

export function buildOptimizationCompletedPayload(
  jobId: string,
  result: OptimizationCompletionEventPayload,
  timestamp: number,
) {
  if (result?.cancelled === true) {
    return {
      completedPayload: null,
      statusPayload: {
        optimizationId: jobId,
        status: 'CANCELLED' as const,
        timestamp,
      },
    };
  }

  const totalIterations =
    typeof result?.iterations === 'number' ? result.iterations : null;
  const configuredMaxIterations =
    typeof result?.maxIterations === 'number' ? result.maxIterations : null;
  const completedEarly =
    totalIterations !== null && configuredMaxIterations !== null
      ? totalIterations < configuredMaxIterations
      : null;

  return {
    completedPayload: {
      optimizationId: jobId,
      finalCost: result?.fitness,
      totalIterations,
      configuredMaxIterations,
      completedEarly,
      duration: result?.executionTime,
      timestamp,
    },
    statusPayload: {
      optimizationId: jobId,
      status: 'COMPLETED' as const,
      timestamp,
    },
  };
}

export function buildOptimizationStatusChangedPayload(
  optimizationId: string,
  status: OptimizationStatusPayload['status'],
  timestamp: number,
): OptimizationStatusPayload {
  return { optimizationId, status, timestamp };
}

export function buildOptimizationErrorPayload(
  optimizationId: string,
  error: string,
  timestamp: number,
  details?: {
    name?: string;
    failureCode?: string | null;
    unplacedCount?: number;
  },
) {
  return { optimizationId, error, timestamp, ...details };
}
