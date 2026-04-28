import { DayOfWeek, PreferenceLevel } from '@sijaku/database';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsInt, Min, Max } from 'class-validator';

export class AddResearchDayDto {
  @ApiProperty({
    description: 'Day of week for research',
    enum: DayOfWeek,
    example: 'WEDNESDAY',
  })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;
}

export class AddPreferredTimeDto {
  @ApiProperty({
    description: 'Day of week',
    enum: DayOfWeek,
    example: 'MONDAY',
  })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;

  @ApiProperty({
    description: 'Start time slot (1-17)',
    example: 1,
    minimum: 1,
    maximum: 17,
  })
  @IsInt()
  @Min(1)
  @Max(17)
  startSlot: number;

  @ApiProperty({
    description: 'End time slot (1-17)',
    example: 4,
    minimum: 1,
    maximum: 17,
  })
  @IsInt()
  @Min(1)
  @Max(17)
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
