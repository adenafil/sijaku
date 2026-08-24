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

  it('rejects non-consecutive academic years and duplicate prodi codes', () => {
    const result = completeInitialSetupSchema.safeParse({
      academicYear: '2026/2028',
      semesterType: 'GANJIL',
      programStudis: [
        { code: 'if', name: 'Informatika' },
        { code: 'IF', name: 'Sistem Informasi' },
      ],
    })

    expect(result.success).toBe(false)
  })
})
