import { describe, expect, it } from 'vitest'

import { LECTURERS_EXPORT_ENDPOINT } from './lecturers.api'

describe('lecturers api contract', () => {
  it('uses the import-ready lecturers export endpoint', () => {
    expect(LECTURERS_EXPORT_ENDPOINT).toBe('/import/lecturers/export')
  })
})
