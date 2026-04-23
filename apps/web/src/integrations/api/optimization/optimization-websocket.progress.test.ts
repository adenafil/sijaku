import { describe, expect, it } from 'vitest'
import { OptimizationStatus, type OptimizationCompletionEvent } from './optimization.types'
import { buildCompletedOptimizationProgressView } from './optimization-websocket.progress'

describe('buildCompletedOptimizationProgressView', () => {
  it('preserves terminal completion metadata for the monitor cache', () => {
    const completionEvent: OptimizationCompletionEvent = {
      optimizationId: 'opt-1',
      finalCost: 321,
      duration: 45000,
      totalIterations: 19227,
      configuredMaxIterations: 20000,
      completedEarly: true,
      timestamp: 123456,
    }

    const result = buildCompletedOptimizationProgressView('opt-1', completionEvent, {
      optimizationId: 'opt-1',
      iteration: 19000,
      currentCost: 400,
      bestCost: 350,
      temperature: 0.1,
      hardViolations: 0,
      softViolations: 4,
      progress: 0.95,
    })

    expect(result).toEqual(
      expect.objectContaining({
        optimizationId: 'opt-1',
        status: OptimizationStatus.COMPLETED,
        progress: 1,
        iteration: 19227,
        totalIterations: 19227,
        configuredMaxIterations: 20000,
        completedEarly: true,
        duration: 45000,
        currentCost: 321,
        bestCost: 321,
      }),
    )
  })
})
