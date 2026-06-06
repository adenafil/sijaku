import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { resolveSolverParameters } from '../../../queue/solver-parameters.js'

describe('solver parameters', () => {
  test('preserves logInterval from resolved parameters', () => {
    expect(resolveSolverParameters({ logInterval: 500 }).logInterval).toBe(500)
  })

  test('job processor uses the resolved logInterval instead of a hardcoded value', () => {
    const source = readFileSync(
      resolve(import.meta.dirname, '../../../queue/job-processor.ts'),
      'utf8',
    )

    expect(source).toContain('logInterval: resolvedParameters.logInterval')
    expect(source).not.toContain('logInterval: 10_000')
  })
})
