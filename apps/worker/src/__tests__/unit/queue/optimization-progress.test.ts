import { describe, expect, it } from 'bun:test'
import { calculateOptimizationProgress } from '../../../queue/optimization-progress'

describe('calculateOptimizationProgress', () => {
  it('uses the configured max iterations instead of a hardcoded default', () => {
    expect(calculateOptimizationProgress(2500, 5000)).toBe(0.5)
    expect(calculateOptimizationProgress(2500, 10000)).toBe(0.25)
  })

  it('clamps the result into the 0..1 range', () => {
    expect(calculateOptimizationProgress(-10, 5000)).toBe(0)
    expect(calculateOptimizationProgress(6000, 5000)).toBe(1)
  })
})
