import { ApiProperty } from '@nestjs/swagger';
import { SemesterType } from '@sijaku/database';
import { IsEnum, IsString, Matches } from 'class-validator';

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
