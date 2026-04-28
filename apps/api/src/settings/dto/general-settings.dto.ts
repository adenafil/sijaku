import { ApiProperty } from '@nestjs/swagger';
import { SemesterType } from '@sijaku/database';
import { IsEnum, IsString, Matches } from 'class-validator';

export class GeneralSettingsDto {
  @ApiProperty({ example: '2025/2026' })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GENAP })
  semesterType: SemesterType;

  @ApiProperty({ example: 'Semester Genap 2025/2026' })
  semesterLabel: string;

  @ApiProperty({ example: 'Jadwal Perkuliahan TA 2025-2026 Genap' })
  pdfTitle: string;
}

export class UpdateGeneralSettingsDto {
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
