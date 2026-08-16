import { ApiProperty } from '@nestjs/swagger';
import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { SemesterType } from '@sijaku/database';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import { OptimizationPreset } from '../../optimization/helpers/optimization-preset.helper';
import { OptimizationParamsDto } from '../../optimization/dto/optimization.dto';

export class OptimizationAdvancedOverridesDto extends PartialType(
  OptimizationParamsDto,
) {}

export class AcademicVersionDto {
  @ApiProperty({ example: '8f9f3cb6-bfd9-4956-8c86-9b88e9f8be11' })
  id: string;

  @ApiProperty({ example: '2025/2026' })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GENAP })
  semesterType: SemesterType;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: 'Semester Genap 2025/2026' })
  semesterLabel: string;

  @ApiProperty({ example: 'Jadwal Perkuliahan TA 2025-2026 Genap' })
  pdfTitle: string;

  @ApiProperty({ example: '2026-06-06T08:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-06-06T08:00:00.000Z' })
  updatedAt: Date;
}

export class GeneralSettingsDto {
  @ApiProperty({ example: '8f9f3cb6-bfd9-4956-8c86-9b88e9f8be11' })
  activeVersionId: string;

  @ApiProperty({ example: '2025/2026' })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GENAP })
  semesterType: SemesterType;

  @ApiProperty({ example: 'Semester Genap 2025/2026' })
  semesterLabel: string;

  @ApiProperty({ example: 'Jadwal Perkuliahan TA 2025-2026 Genap' })
  pdfTitle: string;

  @ApiProperty({ enum: OptimizationPreset, example: OptimizationPreset.FAST })
  defaultOptimizationPreset: OptimizationPreset;

  @ApiProperty({ example: true })
  askOptimizationPresetBeforeStart: boolean;

  @ApiPropertyOptional({
    type: OptimizationAdvancedOverridesDto,
    description:
      'Global sparse advanced overrides applied on top of preset-based optimization runs',
  })
  optimizationAdvancedOverrides: OptimizationAdvancedOverridesDto;
}

export class SecuritySettingsDto {
  @ApiProperty({ example: false })
  publicRegistrationEnabled: boolean;
}

export class PublicRegistrationStatusDto {
  @ApiProperty({ example: false })
  publicRegistrationEnabled: boolean;
}

export class UpdateSecuritySettingsDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  publicRegistrationEnabled: boolean;
}

export class CreateAcademicVersionDto {
  @ApiProperty({ example: '2025/2026' })
  @IsString()
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'academicYear must be in YYYY/YYYY format',
  })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GENAP })
  @IsEnum(SemesterType)
  semesterType: SemesterType;
}

export class UpdateAcademicVersionDto {
  @ApiProperty({ example: '2025/2026' })
  @IsString()
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'academicYear must be in YYYY/YYYY format',
  })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GENAP })
  @IsEnum(SemesterType)
  semesterType: SemesterType;
}

export class UpdateOptimizationPreferencesDto {
  @ApiProperty({ enum: OptimizationPreset, example: OptimizationPreset.FAST })
  @IsEnum(OptimizationPreset)
  defaultOptimizationPreset: OptimizationPreset;

  @ApiProperty({ example: true })
  @IsBoolean()
  askOptimizationPresetBeforeStart: boolean;

  @ApiPropertyOptional({ type: OptimizationAdvancedOverridesDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => OptimizationAdvancedOverridesDto)
  optimizationAdvancedOverrides?: OptimizationAdvancedOverridesDto;
}
