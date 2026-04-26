import type {
  OptimizationHistoryItem,
  OptimizationMetrics,
} from '@/integrations/api/optimization/optimization.types'

/**
 * Derives dashboard metrics from optimization history when the API response
 * does not include a stored metrics object. The last history point is treated
 * as the final optimization snapshot.
 */
export function calculateMetricsFromHistory(
  history: OptimizationHistoryItem[],
  duration?: string,
): OptimizationMetrics | undefined {
  if (!history || history.length === 0) {
    return undefined
  }

  const firstPoint = history[0]
  const lastPoint = history[history.length - 1]

  const initialCost = firstPoint.bestCost ?? firstPoint.currentCost ?? 0
  const finalCost = lastPoint.bestCost ?? lastPoint.currentCost ?? 0
  const improvement =
    lastPoint.improvement ??
    (initialCost > 0 ? ((initialCost - finalCost) / initialCost) * 100 : 0)

  let convergenceIteration = lastPoint.convergenceIteration ?? lastPoint.iteration
  const lastBestCost = finalCost
  if (lastPoint.convergenceIteration === undefined) {
    for (let i = history.length - 1; i >= 0; i--) {
      if (history[i].bestCost !== lastBestCost) {
        convergenceIteration = history[i + 1]?.iteration ?? history[i].iteration
        break
      }
    }
  }

  return {
    finalCost,
    initialCost,
    improvement,
    hardViolations: lastPoint.hardViolations ?? 0,
    softViolations: lastPoint.softViolations ?? 0,
    totalIterations: lastPoint.iteration ?? history.length,
    totalReheats: lastPoint.totalReheats ?? 0,
    tabuHits: lastPoint.tabuHits ?? 0,
    acceptedMoves: lastPoint.acceptedMoves ?? 0,
    rejectedMoves: lastPoint.rejectedMoves ?? 0,
    duration: duration ?? 'N/A',
    convergenceIteration,
  }
}
