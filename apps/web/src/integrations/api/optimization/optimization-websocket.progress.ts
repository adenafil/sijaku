import { OptimizationStatus, type OptimizationCompletionEvent, type OptimizationProgressView } from './optimization.types'

/**
 * Merges a completion event with the latest progress snapshot so completed
 * optimizations keep live metrics while becoming terminal in the UI cache.
 */
export function buildCompletedOptimizationProgressView(
  optimizationId: string,
  completionEvent: OptimizationCompletionEvent,
  previousProgress?: OptimizationProgressView,
): OptimizationProgressView {
  return {
    ...previousProgress,
    optimizationId,
    status: OptimizationStatus.COMPLETED,
    progress: 1,
    iteration: completionEvent.totalIterations ?? previousProgress?.iteration ?? 0,
    totalIterations:
      completionEvent.totalIterations ??
      previousProgress?.totalIterations ??
      previousProgress?.iteration ??
      0,
    configuredMaxIterations:
      completionEvent.configuredMaxIterations ??
      previousProgress?.configuredMaxIterations ??
      null,
    completedEarly:
      completionEvent.completedEarly ??
      previousProgress?.completedEarly ??
      null,
    duration: completionEvent.duration ?? previousProgress?.duration,
    currentCost: completionEvent.finalCost ?? previousProgress?.currentCost ?? 0,
    bestCost: completionEvent.finalCost ?? previousProgress?.bestCost ?? 0,
    temperature: previousProgress?.temperature ?? 0,
    hardViolations: previousProgress?.hardViolations ?? 0,
    softViolations: previousProgress?.softViolations ?? 0,
    timestamp: completionEvent.timestamp ?? Date.now(),
  }
}
