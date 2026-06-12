import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve(import.meta.dirname, 'optimization.tsx'), 'utf8')

describe('optimization settings save error contract', () => {
  it('humanizes optimization validation messages instead of showing backend DTO paths', () => {
    expect(source).toContain('await updateOptimizationPreferencesMutation.mutateAsync(data)')
    expect(source).toContain('humanizeOptimizationSettingsErrorMessage(error.message)')
    expect(source).toContain("'Failed to save optimization settings'")
    expect(source).toContain('throw error')
  })

  it('does not keep the previous hardcoded save-failure toast', () => {
    expect(source).not.toContain("toast.error('Failed to save optimization settings')")
  })
})
