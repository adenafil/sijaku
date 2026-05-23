import { OptimizationStatus } from '@sijaku/database';
import { OptimizationProgressDto } from '../dto/optimization.dto';
import {
  OptimizationProgressCalculationInput,
  RedisOptimizationProgress,
} from '../types/optimization-internal.types';

/**
 * Parses a Redis string value into an optimization progress snapshot.
 *
 * This helper is used when the API reads the latest real-time optimization
 * state from Redis before combining it with persisted iteration data from the
 * database.
 *
 * Returns `null` when Redis does not contain a value. If a value exists, it
 * must be a JSON object that matches {@link RedisOptimizationProgress}.
 *
 * @param raw Raw string returned by `redisClient.get(...)`.
 * @returns Parsed Redis optimization progress object, or `null` when Redis has
 * no value.
 *
 * @example
 * ```ts
 * const redisData = await redisClient.get(
 *   `optimization:progress:${optimizationId}`,
 * );
 *
 * const redisProgress = parseRedisProgress(redisData);
 *
 * return calculateOptimizationProgress({
 *   result,
 *   latestIteration,
 *   redisProgress,
 *   jobState,
 * });
 * ```
 *
 * @example
 * ```ts
 * parseRedisProgress('{"iteration":12,"cost":420,"bestCost":400}');
 * // => { iteration: 12, cost: 420, bestCost: 400 }
 *
 * parseRedisProgress(null);
 * // => null
 * ```
 */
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
 * Builds a normalized optimization progress DTO from database, Redis, and
 * queue state snapshots.
 *
 * This helper is used by the optimization service after loading:
 * - the persisted optimization result from the database
 * - the latest iteration snapshot from the database
 * - the real-time worker progress stored in Redis
 * - the BullMQ job state
 *
 * The calculation prefers Redis values for live progress because they reflect
 * the worker's most recent state. When the database already contains a
 * terminal status such as `COMPLETED`, `FAILED`, or `CANCELLED`, that status
 * takes precedence over a possibly stale queue state.
 *
 * @param input Combined progress calculation input from result, iteration,
 * Redis progress, and queue state.
 * @returns A normalized progress DTO ready to be returned by the API.
 *
 * @example
 * ```ts
 * const redisData = await redisClient.get(
 *   `optimization:progress:${optimizationId}`,
 * );
 *
 * const redisProgress = parseRedisProgress(redisData);
 * const latestIteration = await prisma.optimizationIteration.findFirst({
 *   where: { optimizationId },
 *   orderBy: { iteration: 'desc' },
 * });
 *
 * return calculateOptimizationProgress({
 *   result,
 *   latestIteration,
 *   redisProgress,
 *   jobState,
 * });
 * ```
 *
 * @example
 * ```ts
 * const progress = calculateOptimizationProgress({
 *   result: {
 *     status: OptimizationStatus.RUNNING,
 *     parameters: { maxIterations: 100 },
 *     initialCost: 120,
 *     hardViolations: 3,
 *     softViolations: 4,
 *     executionTime: null,
 *     createdAt: new Date('2026-01-01T00:00:00Z'),
 *     acceptedMoves: null,
 *     rejectedMoves: null,
 *     totalReheats: 0,
 *   },
 *   latestIteration: {
 *     iteration: 10,
 *     cost: 100,
 *     bestCost: 80,
 *     temperature: 50,
 *     hardViolations: 2,
 *     softViolations: 3,
 *     tabuHits: 1,
 *     tabuSize: 5,
 *     tabuListSize: 5,
 *     createdAt: new Date('2026-01-01T00:00:10Z'),
 *   },
 *   redisProgress: {
 *     iteration: 25,
 *     cost: 70,
 *     bestCost: 60,
 *     hardViolations: 1,
 *     softViolations: 2,
 *     timestamp: new Date('2026-01-01T00:00:20Z').getTime(),
 *   },
 *   jobState: 'active',
 * });
 *
 * progress.iteration;
 * // => 25
 *
 * progress.status;
 * // => OptimizationStatus.RUNNING
 * ```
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

/**
 * Reads the configured maximum iteration count from optimization parameters.
 *
 * This helper is used when calculating progress percentage for an optimization
 * run. If `parameters.maxIterations` is not available as a number, it falls
 * back to the default iteration limit used by the progress calculation.
 *
 * @param parameters Optimization parameter payload stored on the result record.
 * @returns The configured `maxIterations` value, or `20000` when it is missing
 * or invalid.
 *
 * @example
 * ```ts
 * const totalIterations = readMaxIterations({
 *   maxIterations: 1000,
 *   coolingRate: 0.95,
 * });
 * // => 1000
 * ```
 *
 * @example
 * ```ts
 * const progress = calculateOptimizationProgress({
 *   result: {
 *     status: OptimizationStatus.RUNNING,
 *     parameters: {},
 *     initialCost: 500,
 *     hardViolations: 0,
 *     softViolations: 0,
 *     executionTime: null,
 *     createdAt: new Date(),
 *   },
 *   latestIteration: {
 *     iteration: 250,
 *     cost: 420,
 *     createdAt: new Date(),
 *   },
 *   redisProgress: null,
 *   jobState: 'active',
 * });
 *
 * progress.totalIterations;
 * // => 20000
 * ```
 */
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
