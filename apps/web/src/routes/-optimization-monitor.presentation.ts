import type {
  OptimizationProgressView,
  OptimizationResult,
} from '@/integrations/api/optimization/optimization.types'
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'

export interface ChartDataPoint {
  iteration: number
  currentCost: number
  bestCost: number
  temperature: number
  hardViolations: number
  softViolations: number
  tabuHits: number
  tabuListSize: number
  isReheating: boolean
}

export interface OptimizationMonitorPresentation {
  status: OptimizationStatus | 'IDLE'
  isTerminal: boolean
  isRunning: boolean
  completedEarly: boolean
  finalIteration: number
  configuredMaxIterations: number
  currentIteration: number
  executionProgressPercent: number
  displayProgressPercent: number
  progressLabel: string
  progressDetail: string
  timeLabel: string
  timeValue: string
  currentCost: number | null
  bestCost: number | null
  temperature: number | null
  hardViolations: number | null
  softViolations: number | null
  tabuHits: number | null
  tabuListSize: number | null
  improvement: string
}

const DEFAULT_MAX_ITERATIONS = 20000

function getConfiguredMaxIterations(
  optimizationConfig?: OptimizationResult,
  progressData?: OptimizationProgressView,
) {
  const configured = [
    progressData?.configuredMaxIterations,
    optimizationConfig?.parameters?.maxIterations,
    optimizationConfig?.config?.maxIterations,
  ].find((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0)

  return configured ?? DEFAULT_MAX_ITERATIONS
}

function getDerivedStatus(
  optimizationConfig?: OptimizationResult,
  progressData?: OptimizationProgressView,
): OptimizationStatus | 'IDLE' {
  const configStatus = optimizationConfig?.status
  if (
    configStatus === OptimizationStatus.COMPLETED ||
    configStatus === OptimizationStatus.FAILED ||
    configStatus === OptimizationStatus.CANCELLED
  ) {
    return configStatus
  }

  if (
    progressData?.status === OptimizationStatus.COMPLETED ||
    progressData?.status === OptimizationStatus.FAILED ||
    progressData?.status === OptimizationStatus.CANCELLED
  ) {
    return progressData.status
  }

  if (progressData && progressData.iteration >= 0) {
    return OptimizationStatus.RUNNING
  }

  return 'IDLE'
}

function clampPercentage(value: number) {
  return Math.min(Math.max(value, 0), 100)
}

function formatDuration(duration?: number | string): string {
  if (typeof duration === 'string' && duration.trim().length > 0) {
    return duration
  }

  if (typeof duration !== 'number' || !Number.isFinite(duration) || duration < 0) {
    return '—'
  }

  const totalSeconds = Math.round(duration / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`
  }

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`
  }

  return `${seconds}s`
}

function formatRemainingTime(
  optimizationConfig?: OptimizationResult,
  progressPercent?: number,
  now: number = Date.now(),
): string {
  const startTimeRaw = optimizationConfig?.startTime ?? optimizationConfig?.createdAt
  if (!startTimeRaw || !progressPercent || progressPercent <= 0 || progressPercent >= 100) {
    return '—'
  }

  const startTime = new Date(startTimeRaw).getTime()
  if (!Number.isFinite(startTime)) {
    return '—'
  }

  const elapsed = now - startTime
  if (!Number.isFinite(elapsed) || elapsed <= 0) {
    return '—'
  }

  const fraction = progressPercent / 100
  const estimatedTotal = elapsed / fraction
  const remaining = Math.max(estimatedTotal - elapsed, 0)
  return formatDuration(remaining)
}

function calculateImprovement(
  progressData?: OptimizationProgressView,
  chartData: ChartDataPoint[] = [],
): string {
  if (typeof progressData?.improvement === 'number' && Number.isFinite(progressData.improvement)) {
    return progressData.improvement.toFixed(1)
  }

  const initialCost = chartData[0]?.currentCost
  const bestCost = progressData?.bestCost ?? chartData[chartData.length - 1]?.bestCost

  if (
    typeof initialCost === 'number' &&
    Number.isFinite(initialCost) &&
    initialCost > 0 &&
    typeof bestCost === 'number' &&
    Number.isFinite(bestCost)
  ) {
    return (((initialCost - bestCost) / initialCost) * 100).toFixed(1)
  }

  return '0.0'
}

export function deriveOptimizationMonitorPresentation({
  optimizationConfig,
  progressData,
  chartData = [],
  now = Date.now(),
}: {
  optimizationConfig?: OptimizationResult
  progressData?: OptimizationProgressView
  chartData?: ChartDataPoint[]
  now?: number
}): OptimizationMonitorPresentation {
  const configuredMaxIterations = getConfiguredMaxIterations(optimizationConfig, progressData)
  const status = getDerivedStatus(optimizationConfig, progressData)
  const isTerminal =
    status === OptimizationStatus.COMPLETED || status === OptimizationStatus.FAILED || status === OptimizationStatus.CANCELLED
  const isRunning = status === OptimizationStatus.RUNNING
  const latestChartData = chartData[chartData.length - 1]

  const currentIteration =
    progressData?.iteration ??
    latestChartData?.iteration ??
    0
  const finalIteration =
    progressData?.totalIterations ??
    optimizationConfig?.totalIterations ??
    currentIteration

  const executionProgressPercent = clampPercentage(
    (currentIteration / configuredMaxIterations) * 100,
  )
  const displayProgressPercent = status === OptimizationStatus.COMPLETED ? 100 : executionProgressPercent
  const completedEarly =
    status === OptimizationStatus.COMPLETED &&
    (
      progressData?.completedEarly === true ||
      (finalIteration > 0 && finalIteration < configuredMaxIterations)
    )

  let progressLabel = 'Progress unavailable'
  let progressDetail = `Iteration ${currentIteration.toLocaleString()} / ${configuredMaxIterations.toLocaleString()}`
  let timeLabel = 'Estimated time remaining'
  let timeValue = formatRemainingTime(optimizationConfig, executionProgressPercent, now)

  if (status === OptimizationStatus.COMPLETED) {
    progressLabel = completedEarly
      ? `Finished early after converging at iteration ${finalIteration.toLocaleString()}`
      : 'Finished all iterations'
    progressDetail = `Completed at iteration ${finalIteration.toLocaleString()} of ${configuredMaxIterations.toLocaleString()}`
    timeLabel = 'Completed in'
    timeValue = formatDuration(progressData?.duration ?? optimizationConfig?.duration)
  } else if (status === OptimizationStatus.FAILED) {
    progressLabel = 'Optimization failed'
    timeLabel = 'Ended'
    timeValue = 'Failed'
  } else if (status === OptimizationStatus.CANCELLED) {
    progressLabel = 'Optimization cancelled'
    timeLabel = 'Ended'
    timeValue = 'Cancelled'
  } else if (status === OptimizationStatus.RUNNING) {
    progressLabel = 'Monitoring real-time algorithm execution'
  }

  return {
    status,
    isTerminal,
    isRunning,
    completedEarly,
    finalIteration,
    configuredMaxIterations,
    currentIteration,
    executionProgressPercent,
    displayProgressPercent,
    progressLabel,
    progressDetail,
    timeLabel,
    timeValue,
    currentCost: progressData?.currentCost ?? latestChartData?.currentCost ?? null,
    bestCost: progressData?.bestCost ?? latestChartData?.bestCost ?? null,
    temperature: progressData?.temperature ?? latestChartData?.temperature ?? null,
    hardViolations: progressData?.hardViolations ?? latestChartData?.hardViolations ?? null,
    softViolations: progressData?.softViolations ?? latestChartData?.softViolations ?? null,
    tabuHits: progressData?.tabuHits ?? latestChartData?.tabuHits ?? null,
    tabuListSize: progressData?.tabuSize ?? latestChartData?.tabuListSize ?? null,
    improvement: calculateImprovement(progressData, chartData),
  }
}
