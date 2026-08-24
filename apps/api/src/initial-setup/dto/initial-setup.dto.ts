import { Type, Transform } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SemesterType } from '@sijaku/database';
import { CreateProgramStudiDto } from '../../program-studi/dto/program-studi.dto';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ClaimInitialAdminDto {
  @ApiProperty({ example: 'Administrator SIJAKU' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: 'admin@institusi.ac.id' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({ minLength: 12, maxLength: 128 })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password: string;
}

export class CompleteInitialSetupDto {
  @ApiProperty({ example: '2026/2027' })
  @IsString()
  @Matches(/^\d{4}\/\d{4}$/, {
    message: 'academicYear must be in YYYY/YYYY format',
  })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GANJIL })
  @IsEnum(SemesterType)
  semesterType: SemesterType;

  @ApiProperty({ type: [CreateProgramStudiDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateProgramStudiDto)
  programStudis: CreateProgramStudiDto[];
}
