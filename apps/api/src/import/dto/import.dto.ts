import { IsOptional, IsBoolean, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

// Helper to convert string to boolean
function toBoolean(value: any): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    return value.toLowerCase() === 'true' || value === '1';
  }
  if (typeof value === 'number') return value === 1;
  return false;
}

export class ImportCoursesDto {
  @ApiPropertyOptional({
    description: 'Overwrite existing data',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  overwrite?: boolean = false;
}

export class ImportLecturersDto {
  @ApiPropertyOptional({
    description: 'Overwrite existing data',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  overwrite?: boolean = false;
}

export class ImportRoomsDto {
  @ApiPropertyOptional({
    description: 'Overwrite existing data',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  overwrite?: boolean = false;
}

export class ExportQueryDto {
  @ApiPropertyOptional({ description: 'Filter by program studi ID' })
  @IsOptional()
  prodiId?: string;

  @ApiPropertyOptional({
    description: 'Filter by class type',
    enum: ['PAGI', 'SORE'],
  })
  @IsOptional()
  classType?: string;

  @ApiPropertyOptional({
    description: 'Filter by room type',
    enum: ['THEORY', 'LAB_MULTIMEDIA'],
  })
  @IsOptional()
  roomType?: string;
}

export interface ImportResult {
  success: boolean;
  imported: number;
  failed: number;
  skipped: number;
  errors: string[];
  details: Array<{
    row: number;
    status: 'success' | 'error' | 'skipped';
    message?: string;
    data?: any;
  }>;
}

export interface ImportStats {
  totalRows: number;
  imported: number;
  updated: number;
  failed: number;
  skipped: number;
  errors: Array<{
    row: number;
    message: string;
    data?: any;
  }>;
}
