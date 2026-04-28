import { OptimizationStatus } from '@sijaku/database';
import { OptimizationProgressDto } from '../dto/optimization.dto';
import {
  OptimizationProgressCalculationInput,
  RedisOptimizationProgress,
} from '../types/optimization-internal.types';

export function parseRedisProgress(
  raw: string | null,
): RedisOptimizationProgress | null {
  if (!raw) {
    return null;
  }

  const parsed = JSON.parse(raw) as unknown;
  return typeof parsed === 'object' && parsed !== null
    ? (parsed as RedisOptimizationProgress)
    : null;
}

/**
 * Calculates the progress DTO by preferring Redis real-time worker state while
 * allowing terminal database statuses to win over stale BullMQ job states.
 */
export function calculateOptimizationProgress({
  result,
  latestIteration,
  redisProgress,
  jobState,
}: OptimizationProgressCalculationInput): OptimizationProgressDto {
  const totalIterations = readMaxIterations(result.parameters);
  const currentIteration =
    redisProgress?.iteration ?? latestIteration?.iteration ?? 0;
  const currentCost =
    redisProgress?.cost ?? latestIteration?.cost ?? result.initialCost ?? 0;
  const bestCost =
    redisProgress?.bestCost ?? latestIteration?.bestCost ?? undefined;
  const temperature =
    redisProgress?.temperature ?? latestIteration?.temperature ?? undefined;
  const hardViolations =
    redisProgress?.hardViolations ??
    latestIteration?.hardViolations ??
    result.hardViolations ??
    0;
  const softViolations =
    redisProgress?.softViolations ??
    latestIteration?.softViolations ??
    result.softViolations ??
    0;
  const tabuHits = redisProgress?.tabuHits ?? latestIteration?.tabuHits ?? 0;
  const tabuSize =
    redisProgress?.tabuSize ??
    latestIteration?.tabuSize ??
    latestIteration?.tabuListSize ??
    0;
  const progress = Math.min((currentIteration / totalIterations) * 100, 100);
  const elapsedTime =
    result.executionTime ||
    (redisProgress?.timestamp
      ? redisProgress.timestamp - new Date(result.createdAt).getTime()
      : latestIteration
        ? new Date(latestIteration.createdAt).getTime() -
          new Date(result.createdAt).getTime()
        : Date.now() - new Date(result.createdAt).getTime());
  const estimatedTimeRemaining =
    progress > 0 && progress < 100
      ? (elapsedTime / progress) * (100 - progress)
      : 0;
  const bestCostValue = bestCost ? Number(bestCost) : Number(currentCost);
  const initialCostValue =
    redisProgress?.initialCost ??
    (result.initialCost
      ? Number(result.initialCost)
      : Number(currentCost) > bestCostValue
        ? Number(currentCost)
        : bestCostValue * 1.1);
  const improvementValue =
    redisProgress?.improvement ??
    (Number(initialCostValue) > 0 && bestCostValue > 0
      ? ((Number(initialCostValue) - bestCostValue) /
          Number(initialCostValue)) *
        100
      : 0);
  const terminalStatuses: OptimizationStatus[] = [
    OptimizationStatus.COMPLETED,
    OptimizationStatus.FAILED,
    OptimizationStatus.CANCELLED,
  ];
  const status = terminalStatuses.includes(result.status)
    ? result.status
    : jobState === 'completed'
      ? OptimizationStatus.COMPLETED
      : jobState === 'failed'
        ? OptimizationStatus.FAILED
        : jobState === 'waiting' || jobState === 'active'
          ? OptimizationStatus.RUNNING
          : result.status;

  return {
    iteration: currentIteration,
    totalIterations,
    cost: Number(currentCost),
    bestCost: bestCostValue,
    temperature: temperature ? Number(temperature) : undefined,
    hardViolations,
    softViolations,
    tabuHits,
    tabuSize,
    tabuListSize: tabuSize,
    progress,
    status,
    elapsedTime,
    estimatedTimeRemaining,
    initialCost: Number(initialCostValue),
    improvement: Number(improvementValue),
    acceptedMoves:
      redisProgress?.acceptedMoves ?? result.acceptedMoves ?? undefined,
    rejectedMoves:
      redisProgress?.rejectedMoves ?? result.rejectedMoves ?? undefined,
    totalReheats: redisProgress?.totalReheats ?? result.totalReheats ?? 0,
    convergenceIteration: redisProgress?.convergenceIteration ?? undefined,
    stagnationCount: redisProgress?.stagnationCount ?? undefined,
    phase: redisProgress?.phase ?? undefined,
  };
}

function readMaxIterations(parameters: unknown) {
  if (
    parameters &&
    typeof parameters === 'object' &&
    'maxIterations' in parameters &&
    typeof parameters.maxIterations === 'number'
  ) {
    return parameters.maxIterations;
  }

  return 20000;
}
