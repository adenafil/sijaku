import { DayOfWeek } from '@sijaku/database';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, Max, Min } from 'class-validator';

export class AddLecturerUnavailabilityDto {
  @ApiProperty({
    description: 'Day of week',
    enum: DayOfWeek,
    example: 'THURSDAY',
  })
  @IsEnum(DayOfWeek)
  day: DayOfWeek;

  @ApiProperty({ description: 'Start time slot (1-17)', example: 15 })
  @IsInt()
  @Min(1)
  @Max(17)
  startSlot: number;

  @ApiProperty({ description: 'End time slot (1-17)', example: 17 })
  @IsInt()
  @Min(1)
  @Max(17)
  endSlot: number;
}
