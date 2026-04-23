import { describe, expect, it } from 'vitest'
import { OptimizationStatus, type OptimizationResult } from '@/integrations/api/optimization/optimization.types'
import {
  deriveOptimizationMonitorPresentation,
  type ChartDataPoint,
} from './-optimization-monitor.presentation'

function createOptimizationConfig(
  overrides: Partial<OptimizationResult> = {},
): OptimizationResult {
  return {
    id: 'opt-1',
    algorithm: 'HYBRID' as any,
    status: OptimizationStatus.RUNNING,
    createdAt: new Date('2026-04-21T10:00:00.000Z'),
    updatedAt: new Date('2026-04-21T10:00:00.000Z'),
    parameters: {
      maxIterations: 20000,
    },
    ...overrides,
  }
}

function createChartData(): ChartDataPoint[] {
  return [
    {
      iteration: 1,
      currentCost: 1000,
      bestCost: 1000,
      temperature: 100,
      hardViolations: 4,
      softViolations: 20,
      tabuHits: 0,
      tabuListSize: 0,
      isReheating: false,
    },
    {
      iteration: 9600,
      currentCost: 620,
      bestCost: 580,
      temperature: 5,
      hardViolations: 1,
      softViolations: 8,
      tabuHits: 14,
      tabuListSize: 32,
      isReheating: false,
    },
  ]
}

describe('deriveOptimizationMonitorPresentation', () => {
  it('shows running progress from iteration against configured max iterations', () => {
    const view = deriveOptimizationMonitorPresentation({
      optimizationConfig: createOptimizationConfig(),
      progressData: {
        optimizationId: 'opt-1',
        iteration: 9600,
        currentCost: 620,
        bestCost: 580,
        temperature: 5,
        hardViolations: 1,
        softViolations: 8,
        progress: 0.48,
        status: OptimizationStatus.RUNNING,
      },
      chartData: createChartData(),
      now: new Date('2026-04-21T10:10:00.000Z').getTime(),
    })

    expect(view.status).toBe('RUNNING')
    expect(view.displayProgressPercent).toBe(48)
    expect(view.timeLabel).toBe('Estimated time remaining')
    expect(view.timeValue).not.toBe('—')
  })

  it('shows 100% and completed copy when the solver reaches max iterations', () => {
    const view = deriveOptimizationMonitorPresentation({
      optimizationConfig: createOptimizationConfig({
        status: OptimizationStatus.COMPLETED,
        duration: 45000,
        totalIterations: 20000,
      }),
      progressData: {
        optimizationId: 'opt-1',
        iteration: 20000,
        totalIterations: 20000,
        configuredMaxIterations: 20000,
        currentCost: 500,
        bestCost: 500,
        temperature: 0.1,
        hardViolations: 0,
        softViolations: 3,
        progress: 1,
        status: OptimizationStatus.COMPLETED,
      },
      chartData: createChartData(),
    })

    expect(view.status).toBe('COMPLETED')
    expect(view.displayProgressPercent).toBe(100)
    expect(view.completedEarly).toBe(false)
    expect(view.timeLabel).toBe('Completed in')
    expect(view.progressLabel).toBe('Finished all iterations')
  })

  it('shows 100% and finished-early copy when completion arrives below max iterations', () => {
    const view = deriveOptimizationMonitorPresentation({
      optimizationConfig: createOptimizationConfig({
        status: OptimizationStatus.RUNNING,
      }),
      progressData: {
        optimizationId: 'opt-1',
        iteration: 19227,
        totalIterations: 19227,
        configuredMaxIterations: 20000,
        completedEarly: true,
        currentCost: 500,
        bestCost: 500,
        temperature: 0.1,
        hardViolations: 0,
        softViolations: 3,
        progress: 1,
        status: OptimizationStatus.COMPLETED,
      },
      chartData: createChartData(),
    })

    expect(view.status).toBe('COMPLETED')
    expect(view.displayProgressPercent).toBe(100)
    expect(view.completedEarly).toBe(true)
    expect(view.progressLabel).toContain('Finished early')
    expect(view.progressDetail).toContain('19,227')
  })

  it('keeps failed jobs out of the completed headline state', () => {
    const view = deriveOptimizationMonitorPresentation({
      optimizationConfig: createOptimizationConfig({
        status: OptimizationStatus.FAILED,
      }),
      progressData: {
        optimizationId: 'opt-1',
        iteration: 8000,
        currentCost: 700,
        bestCost: 650,
        temperature: 2,
        hardViolations: 2,
        softViolations: 12,
        progress: 0.4,
      },
      chartData: createChartData(),
    })

    expect(view.status).toBe('FAILED')
    expect(view.displayProgressPercent).toBe(40)
    expect(view.timeLabel).toBe('Ended')
    expect(view.timeValue).toBe('Failed')
  })

  it('preserves cancelled instead of remapping it to failed', () => {
    const view = deriveOptimizationMonitorPresentation({
      optimizationConfig: createOptimizationConfig({
        status: OptimizationStatus.CANCELLED,
      }),
    })

    expect(view.status).toBe('CANCELLED')
    expect(view.timeLabel).toBe('Ended')
    expect(view.timeValue).toBe('Cancelled')
  })
})
