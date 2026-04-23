export function calculateOptimizationProgress(iteration: number, maxIterations: number): number {
  if (!Number.isFinite(maxIterations) || maxIterations <= 0) {
    return 0
  }

  return Math.min(Math.max(iteration, 0) / maxIterations, 1)
}
