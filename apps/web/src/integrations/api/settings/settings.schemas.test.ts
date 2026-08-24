import { describe, expect, it } from 'vitest'

import {
  createAcademicVersionSchema,
  updateAcademicVersionInputSchema,
} from '../server-function-schemas'

describe('academic version schemas', () => {
  it('accepts an academic year outside the previous generated range', () => {
    expect(
      createAcademicVersionSchema.parse({
        academicYear: '2035/2036',
        semesterType: 'GANJIL',
      }),
    ).toEqual({
      academicYear: '2035/2036',
      semesterType: 'GANJIL',
    })
  })

  it('normalizes surrounding whitespace', () => {
    expect(
      createAcademicVersionSchema.parse({
        academicYear: '  2026/2027  ',
        semesterType: 'GENAP',
      }),
    ).toEqual({
      academicYear: '2026/2027',
      semesterType: 'GENAP',
    })
  })

  it.each(['2026-2027', '2026/2028'])(
    'rejects an invalid academic year: %s',
    (academicYear) => {
      expect(
        createAcademicVersionSchema.safeParse({
          academicYear,
          semesterType: 'GANJIL',
        }).success,
      ).toBe(false)
    },
  )

  it('validates update ids, academic years, and semester types', () => {
    expect(
      updateAcademicVersionInputSchema.safeParse({
        id: 'version-1',
        payload: {
          academicYear: '2026/2027',
          semesterType: 'GENAP',
        },
      }).success,
    ).toBe(true)

    expect(
      updateAcademicVersionInputSchema.safeParse({
        id: '',
        payload: {
          academicYear: '2026/2028',
          semesterType: 'PENDEK',
        },
      }).success,
    ).toBe(false)
  })
})
