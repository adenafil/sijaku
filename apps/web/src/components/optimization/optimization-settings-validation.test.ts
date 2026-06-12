import { describe, expect, it } from 'vitest'

import { getPresetConfig } from '@/lib/optimization-types'

import {
  buildOptimizationSettingsDraft,
  validateOptimizationSettingsDraft,
} from './optimization-settings-validation'

describe('optimization settings client validation', () => {
  it('rejects logInterval below the backend minimum', () => {
    const draft = buildOptimizationSettingsDraft(getPresetConfig('FAST'))
    draft.logInterval = '0'

    const result = validateOptimizationSettingsDraft(draft)

    expect(result.success).toBe(false)
    if (result.success) {
      throw new Error('Expected invalid optimization settings draft')
    }
    expect(result.fieldErrors.logInterval).toBe(
      'Log interval tidak boleh kurang dari 1',
    )
  })

  it('rejects early stop iterations below the integer minimum', () => {
    const draft = buildOptimizationSettingsDraft(getPresetConfig('FAST'))
    draft.intensificationEarlyStopNoBestImproveIterations = '0'

    const result = validateOptimizationSettingsDraft(draft)

    expect(result.success).toBe(false)
    if (result.success) {
      throw new Error('Expected invalid optimization settings draft')
    }
    expect(result.fieldErrors.intensificationEarlyStopNoBestImproveIterations).toBe(
      'Early stop no-best-improve tidak boleh kurang dari 1',
    )
  })

  it('rejects coolingRate outside the allowed decimal range', () => {
    const draft = buildOptimizationSettingsDraft(getPresetConfig('FAST'))
    draft.coolingRate = '1.2'

    const result = validateOptimizationSettingsDraft(draft)

    expect(result.success).toBe(false)
    if (result.success) {
      throw new Error('Expected invalid optimization settings draft')
    }
    expect(result.fieldErrors.coolingRate).toBe(
      'Cooling rate tidak boleh lebih dari 0.9999',
    )
  })

  it('parses valid values into a typed SA config', () => {
    const draft = buildOptimizationSettingsDraft(getPresetConfig('FAST'))
    draft.logInterval = '750'
    draft.coolingRate = '0.95'
    draft.maxIterations = '25000'

    const result = validateOptimizationSettingsDraft(draft)

    expect(result.success).toBe(true)

    if (!result.success) {
      throw new Error('Expected valid optimization settings draft')
    }

    expect(result.data.logging.logInterval).toBe(750)
    expect(result.data.coolingRate).toBe(0.95)
    expect(result.data.maxIterations).toBe(25000)
  })
})
