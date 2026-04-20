import { IsString, IsOptional, IsInt, Min, Max } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export {
  BulkDeleteDto,
  BulkDeleteResultDto,
} from '../../common/dto/bulk-delete.dto';

export class CreateLecturerDto {
  @ApiProperty({ description: 'Lecturer code/NIP', example: 'D001' })
  @IsString()
  code: string;

  @ApiProperty({ description: 'Lecturer full name', example: 'Dr. John Doe' })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Program studi ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  prodiId: string;

  @ApiPropertyOptional({ description: 'Transit time in minutes', example: 15 })
  @IsOptional()
  @IsInt()
  @Min(0)
  transitTime?: number;

  @ApiPropertyOptional({ description: 'Maximum daily periods', example: 8 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(11)
  maxDailyPeriods?: number;

  @ApiPropertyOptional({
    description: 'Preferred room ID or code',
    example: 'R101',
  })
  @IsOptional()
  @IsString()
  preferredRoom?: string;
}

export class UpdateLecturerDto {
  @ApiPropertyOptional({ description: 'Lecturer code/NIP', example: 'D001' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'Lecturer full name',
    example: 'Dr. John Doe',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    description: 'Program studi ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  prodiId?: string;

  @ApiPropertyOptional({ description: 'Transit time in minutes', example: 15 })
  @IsOptional()
  @IsInt()
  @Min(0)
  transitTime?: number;

  @ApiPropertyOptional({ description: 'Maximum daily periods', example: 8 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(11)
  maxDailyPeriods?: number;

  @ApiPropertyOptional({
    description: 'Preferred room ID or code',
    example: 'R101',
  })
  @IsOptional()
  @IsString()
  preferredRoom?: string;
}
