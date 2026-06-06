import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SemesterType } from '@sijaku/database';
import {
  CreateAcademicVersionDto,
  UpdateOptimizationPreferencesDto,
} from './general-settings.dto';
import { OptimizationPreset } from '../../optimization/helpers/optimization-preset.helper';

describe('CreateAcademicVersionDto', () => {
  it('should accept 2025/2026', async () => {
    const dto = plainToInstance(CreateAcademicVersionDto, {
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('should reject 2025-2026', async () => {
    const dto = plainToInstance(CreateAcademicVersionDto, {
      academicYear: '2025-2026',
      semesterType: SemesterType.GENAP,
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
  });

  it('should reject non 4-digit format', async () => {
    const dto = plainToInstance(CreateAcademicVersionDto, {
      academicYear: '25/2026',
      semesterType: SemesterType.GENAP,
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
  });
});

describe('UpdateOptimizationPreferencesDto', () => {
  it('accepts a valid preset preference payload', async () => {
    const dto = plainToInstance(UpdateOptimizationPreferencesDto, {
      defaultOptimizationPreset: OptimizationPreset.MEDIUM,
      askOptimizationPresetBeforeStart: false,
      optimizationAdvancedOverrides: {
        maxIterations: 75000,
        tabuSearchEnabled: true,
      },
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects an unknown preset value', async () => {
    const dto = plainToInstance(UpdateOptimizationPreferencesDto, {
      defaultOptimizationPreset: 'CUSTOM',
      askOptimizationPresetBeforeStart: true,
    });

    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
  });
});
