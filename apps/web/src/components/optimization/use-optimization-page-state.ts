import {
  OptimizationStatus,
  type OptimizationResult,
} from '@/integrations/api/optimization/optimization.types';
import type { OptimizationListItem } from './optimization-page.types';

export function isOptimizationActive(status: OptimizationStatus): boolean {
  return (
    status === OptimizationStatus.RUNNING ||
    status === OptimizationStatus.PENDING
  );
}

export function isOptimizationTerminal(
  status?: OptimizationStatus | 'IDLE' | null,
): boolean {
  return (
    status === OptimizationStatus.COMPLETED ||
    status === OptimizationStatus.FAILED ||
    status === OptimizationStatus.CANCELLED
  );
}

/**
 * Chooses the newest running or pending optimization as the live item shown on
 * the list page.
 */
export function selectNewestActiveOptimization<
  T extends { createdAt: string | Date; status: OptimizationStatus },
>(optimizations: T[]): T | undefined {
  return optimizations
    .filter((optimization) => isOptimizationActive(optimization.status))
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )[0];
}

export function selectReplacementActiveOptimization<
  T extends {
    id: string;
    createdAt: string | Date;
    status: OptimizationStatus;
  },
>(
  optimizations: T[],
  activeOptimizationId: string | null,
  terminalOptimizationIds: ReadonlySet<string>,
): T | undefined {
  const candidate = selectNewestActiveOptimization(
    optimizations.filter(
      (optimization) => !terminalOptimizationIds.has(optimization.id),
    ),
  );

  if (!candidate || candidate.id === activeOptimizationId) {
    return undefined;
  }

  return candidate;
}

export function toggleTargetedOperatorName(
  operatorNames: string[],
  operatorName: string,
  enabled: boolean,
): string[] {
  const nextOperators = new Set(operatorNames);
  if (enabled) {
    nextOperators.add(operatorName);
  } else {
    nextOperators.delete(operatorName);
  }

  return Array.from(nextOperators);
}

export function transformToOptimizationListItems(
  opts: OptimizationResult[],
): OptimizationListItem[] {
  return opts.map((opt) => {
    const runtimeOpt = opt as OptimizationListItem;

    return {
      id: opt.id,
      name: opt.name ?? 'Untitled Optimization',
      createdAt: opt.createdAt,
      status: opt.status,
      progress:
        runtimeOpt.iteration && runtimeOpt.maxIterations
          ? Math.min(
              ((runtimeOpt.iteration ?? 0) / (runtimeOpt.maxIterations ?? 1)) *
                100,
              100,
            )
          : 0,
      currentCost: runtimeOpt.currentCost,
      finalCost: opt.finalCost,
      bestCost: opt.bestCost ?? opt.finalCost,
      iteration: runtimeOpt.iteration,
      maxIterations: runtimeOpt.maxIterations,
      hardViolations: runtimeOpt.hardViolations,
      softViolations: runtimeOpt.softViolations,
      failureCode: opt.failureCode,
      unplacedCount: opt.unplacedCount,
    };
  });
}
