import { describe, expect, it } from 'vitest'

import { humanizeOptimizationSettingsErrorMessage } from './optimization-settings-error'

describe('humanizeOptimizationSettingsErrorMessage', () => {
  it('humanizes a single optimization validation message with UI field copy', () => {
    expect(
      humanizeOptimizationSettingsErrorMessage(
        'optimizationAdvancedOverrides.logInterval must not be less than 1',
      ),
    ).toBe('Log interval tidak boleh kurang dari 1.')
  })

  it('humanizes multiple optimization validation messages joined by semicolons', () => {
    expect(
      humanizeOptimizationSettingsErrorMessage(
        'optimizationAdvancedOverrides.logInterval must not be less than 1; optimizationAdvancedOverrides.intensificationEarlyStopNoBestImproveIterations must not be less than 1',
      ),
    ).toBe(
      'Log interval tidak boleh kurang dari 1; Early stop no-best-improve tidak boleh kurang dari 1.',
    )
  })

  it('falls back to the cleaned backend field key when no UI label mapping exists', () => {
    expect(
      humanizeOptimizationSettingsErrorMessage(
        'optimizationAdvancedOverrides.futureSetting must not be less than 2',
      ),
    ).toBe('futureSetting tidak boleh kurang dari 2.')
  })

  it('leaves non-validation messages unchanged', () => {
    expect(
      humanizeOptimizationSettingsErrorMessage('Database connection failed'),
    ).toBe('Database connection failed')
  })
})

