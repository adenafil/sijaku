import { DayOfWeek, PreferenceLevel } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsInt, Min, Max } from 'class-validator';

export class AddResearchDayDto {
  @ApiProperty({
    description: 'Day of week for research',
    enum: DayOfWeek,
    example: 'RABU',
  })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;
}

export class AddPreferredTimeDto {
  @ApiProperty({
    description: 'Day of week',
    enum: DayOfWeek,
    example: 'SENIN',
  })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;

  @ApiProperty({
    description: 'Start time slot (1-11)',
    example: 1,
    minimum: 1,
    maximum: 11,
  })
  @IsInt()
  @Min(1)
  @Max(11)
  startSlot: number;

  @ApiProperty({
    description: 'End time slot (1-11)',
    example: 4,
    minimum: 1,
    maximum: 11,
  })
  @IsInt()
  @Min(1)
  @Max(11)
  endSlot: number;

  @ApiPropertyOptional({
    description: 'Preference level',
    enum: PreferenceLevel,
    default: PreferenceLevel.HIGH,
  })
  @IsOptional()
  @IsEnum(PreferenceLevel)
  preferenceLevel?: PreferenceLevel;
}
