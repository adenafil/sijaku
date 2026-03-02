import { IsString, IsOptional, IsBoolean, IsInt, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateProgramStudiDto {
  @ApiProperty({ description: 'Program studi code', example: 'SI' })
  @IsString()
  code: string;

  @ApiProperty({
    description: 'Program studi name',
    example: 'Sistem Informasi',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Total students', example: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  totalStudents?: number;

  @ApiPropertyOptional({
    description: 'Faculty name',
    example: 'Fakultas Teknologi Informasi',
  })
  @IsOptional()
  @IsString()
  faculty?: string;

  @ApiPropertyOptional({ description: 'Degree type', example: 'S1' })
  @IsOptional()
  @IsString()
  degree?: string;

  @ApiPropertyOptional({
    description: 'Whether the program is active',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateProgramStudiDto {
  @ApiPropertyOptional({ description: 'Program studi code', example: 'SI' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'Program studi name',
    example: 'Sistem Informasi',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Total students', example: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  totalStudents?: number;

  @ApiPropertyOptional({
    description: 'Faculty name',
    example: 'Fakultas Teknologi Informasi',
  })
  @IsOptional()
  @IsString()
  faculty?: string;

  @ApiPropertyOptional({ description: 'Degree type', example: 'S1' })
  @IsOptional()
  @IsString()
  degree?: string;

  @ApiPropertyOptional({
    description: 'Whether the program is active',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
