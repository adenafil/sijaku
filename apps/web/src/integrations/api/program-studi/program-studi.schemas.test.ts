import { describe, expect, it } from 'vitest';
import { programStudiDtoSchema } from './program-studi.schemas';

describe('programStudiDtoSchema', () => {
  it('normalizes valid form data', () => {
    expect(
      programStudiDtoSchema.parse({ code: ' if-1 ', name: ' Informatika ' }),
    ).toEqual({ code: 'IF-1', name: 'Informatika' });
  });

  it('rejects unsupported fields and invalid codes', () => {
    expect(
      programStudiDtoSchema.safeParse({
        code: 'IF_1',
        name: 'Informatika',
        isActive: true,
      }).success,
    ).toBe(false);
  });

  it('enforces database length limits', () => {
    expect(
      programStudiDtoSchema.safeParse({ code: 'ABCDEFGHIJK', name: 'A' })
        .success,
    ).toBe(false);
  });
});
