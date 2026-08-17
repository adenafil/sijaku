import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const normalizeCode = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

const normalizeName = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateProgramStudiDto {
  @ApiProperty({ description: 'Program studi code', example: 'IF' })
  @Transform(normalizeCode)
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  @Matches(/^[A-Z0-9-]+$/, {
    message: 'code may only contain uppercase letters, numbers, and hyphens',
  })
  code: string;

  @ApiProperty({
    description: 'Program studi name',
    example: 'Informatika',
  })
  @Transform(normalizeName)
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name: string;
}

export class UpdateProgramStudiDto {
  @ApiPropertyOptional({ description: 'Program studi code', example: 'IF' })
  @IsOptional()
  @Transform(normalizeCode)
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  @Matches(/^[A-Z0-9-]+$/, {
    message: 'code may only contain uppercase letters, numbers, and hyphens',
  })
  code?: string;

  @ApiPropertyOptional({
    description: 'Program studi name',
    example: 'Informatika',
  })
  @IsOptional()
  @Transform(normalizeName)
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name?: string;
}
