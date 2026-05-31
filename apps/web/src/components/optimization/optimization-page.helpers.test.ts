import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SA_CONFIG,
  DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  buildOptimizationParamsPayload,
} from '@/lib/optimization-types'
import {
  AlgorithmType,
  OptimizationStatus,
  type OptimizationResult,
} from '@/integrations/api/optimization/optimization.types'
import {
  selectNewestActiveOptimization,
  toggleTargetedOperatorName,
  transformToOptimizationListItems,
} from './use-optimization-page-state'

function createOptimization(
  id: string,
  status: OptimizationStatus,
  createdAt: string,
): OptimizationResult {
  return {
    id,
    name: `Optimization ${id}`,
    status,
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
    algorithm: AlgorithmType.HYBRID,
    algorithmType: AlgorithmType.HYBRID,
    parameters: {},
    config: {},
  } as OptimizationResult
}

describe('optimization page helpers', () => {
  it('keeps web defaults aligned with the worker active repair operators', () => {
    expect(DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES).toEqual([
      'Fix Lecturer Conflict',
      'Fix Room Conflict',
      'Fix Max Daily Periods',
      'Fix Room Capacity',
    ])
  })

  it('selects the newest running or pending optimization as active', () => {
    const selected = selectNewestActiveOptimization([
      createOptimization('old-running', OptimizationStatus.RUNNING, '2026-04-20T10:00:00.000Z'),
      createOptimization('new-completed', OptimizationStatus.COMPLETED, '2026-04-21T10:00:00.000Z'),
      createOptimization('new-pending', OptimizationStatus.PENDING, '2026-04-22T10:00:00.000Z'),
    ])

    expect(selected?.id).toBe('new-pending')
  })

  it('transforms API results into optimization list items with progress fallback', () => {
    const [item] = transformToOptimizationListItems([
      {
        ...createOptimization('opt-1', OptimizationStatus.RUNNING, '2026-04-20T10:00:00.000Z'),
        finalCost: 120,
        iteration: 25,
        maxIterations: 100,
      } as OptimizationResult,
    ])

    expect(item).toMatchObject({
      id: 'opt-1',
      name: 'Optimization opt-1',
      progress: 25,
      bestCost: 120,
    })
  })

  it('keeps optimization payload creation on the shared builder', () => {
    const payload = buildOptimizationParamsPayload({
      ...DEFAULT_SA_CONFIG,
      intensificationTargetedOperatorNames: ['Fix Room Conflict', 'Fix Room Conflict', ''],
    })

    expect(payload.intensificationTargetedOperatorNames).toEqual(['Fix Room Conflict'])
    expect('logging' in payload).toBe(false)
  })

  it('falls back to the active worker repair operators when the target list is empty', () => {
    const payload = buildOptimizationParamsPayload({
      ...DEFAULT_SA_CONFIG,
      intensificationTargetedOperatorNames: [' ', ''],
    })

    expect(payload.intensificationTargetedOperatorNames).toEqual([
      'Fix Lecturer Conflict',
      'Fix Room Conflict',
      'Fix Max Daily Periods',
      'Fix Room Capacity',
    ])
  })

  it('toggles targeted operators without mutating the original list', () => {
    const original = ['Fix Room Conflict']
    const added = toggleTargetedOperatorName(original, 'Fix Lecturer Conflict', true)
    const removed = toggleTargetedOperatorName(added, 'Fix Room Conflict', false)

    expect(original).toEqual(['Fix Room Conflict'])
    expect(added).toEqual(['Fix Room Conflict', 'Fix Lecturer Conflict'])
    expect(removed).toEqual(['Fix Lecturer Conflict'])
  })
})
