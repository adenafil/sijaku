import { describe, expect, it } from 'vitest'

import {
  claimInitialAdminSchema,
  completeInitialSetupSchema,
} from '../server-function-schemas'

describe('initial setup schemas', () => {
  it('normalizes the first administrator identity', () => {
    expect(
      claimInitialAdminSchema.parse({
        name: '  Admin SIJAKU  ',
        email: '  ADMIN@EXAMPLE.COM ',
        password: 'password-yang-aman',
      }),
    ).toEqual({
      name: 'Admin SIJAKU',
      email: 'admin@example.com',
      password: 'password-yang-aman',
    })
  })

  it('normalizes surrounding academic-year whitespace', () => {
    const result = completeInitialSetupSchema.parse({
      academicYear: ' 2026/2027 ',
      semesterType: 'GANJIL',
      programStudis: [{ code: 'if', name: 'Informatika' }],
    })

    expect(result.academicYear).toBe('2026/2027')
  })

  it('rejects non-consecutive academic years', () => {
    const result = completeInitialSetupSchema.safeParse({
      academicYear: '2026/2028',
      semesterType: 'GANJIL',
      programStudis: [{ code: 'IF', name: 'Informatika' }],
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['academicYear'])
    }
  })

  it('rejects duplicate normalized prodi codes', () => {
    const result = completeInitialSetupSchema.safeParse({
      academicYear: '2026/2027',
      semesterType: 'GANJIL',
      programStudis: [
        { code: 'if', name: 'Informatika' },
        { code: 'IF', name: 'Sistem Informasi' },
      ],
    })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['programStudis'])
    }
  })
})
