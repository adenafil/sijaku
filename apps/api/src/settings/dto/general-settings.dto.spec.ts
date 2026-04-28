import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SemesterType } from '@sijaku/database';
import { UpdateGeneralSettingsDto } from './general-settings.dto';

describe('UpdateGeneralSettingsDto', () => {
  it('should accept 2025/2026', async () => {
    const dto = plainToInstance(UpdateGeneralSettingsDto, {
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('should reject 2025-2026', async () => {
    const dto = plainToInstance(UpdateGeneralSettingsDto, {
      academicYear: '2025-2026',
      semesterType: SemesterType.GENAP,
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
  });

  it('should reject non 4-digit format', async () => {
    const dto = plainToInstance(UpdateGeneralSettingsDto, {
      academicYear: '25/2026',
      semesterType: SemesterType.GENAP,
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
  });
});
