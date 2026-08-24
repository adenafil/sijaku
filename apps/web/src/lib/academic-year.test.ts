import { describe, expect, it } from 'vitest'

import { academicYearSchema } from './academic-year'

describe('academicYearSchema', () => {
  it.each(['2026/2027', '2035/2036'])(
    'accepts a consecutive academic year: %s',
    (academicYear) => {
      expect(academicYearSchema.parse(academicYear)).toBe(academicYear)
    },
  )

  it('trims surrounding whitespace', () => {
    expect(academicYearSchema.parse('  2026/2027  ')).toBe('2026/2027')
  })

  it.each(['', '2026-2027', '26/27', 'abcd/efgh'])(
    'rejects an invalid format: %s',
    (academicYear) => {
      const result = academicYearSchema.safeParse(academicYear)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('Gunakan format YYYY/YYYY')
      }
    },
  )

  it('rejects non-consecutive years', () => {
    const result = academicYearSchema.safeParse('2026/2028')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        'Tahun ajaran harus berurutan',
      )
    }
  })
})
