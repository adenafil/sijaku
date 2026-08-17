import { z } from 'zod';
import type { CreateProgramStudiDto } from './program-studi.types';

export const programStudiDtoSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(1, 'Kode Program Studi wajib diisi.')
    .max(10, 'Kode Program Studi maksimal 10 karakter.')
    .regex(
      /^[A-Z0-9-]+$/,
      'Kode hanya boleh berisi huruf, angka, dan tanda hubung.',
    ),
  name: z
    .string()
    .trim()
    .min(2, 'Nama Program Studi minimal 2 karakter.')
    .max(255, 'Nama Program Studi maksimal 255 karakter.'),
}) satisfies z.ZodType<CreateProgramStudiDto>;
