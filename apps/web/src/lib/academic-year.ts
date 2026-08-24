import { z } from 'zod'

export const academicYearSchema = z
  .string()
  .trim()
  .regex(/^\d{4}\/\d{4}$/, 'Gunakan format YYYY/YYYY')
  .refine(
    (value) => Number(value.slice(5)) === Number(value.slice(0, 4)) + 1,
    'Tahun ajaran harus berurutan',
  )
