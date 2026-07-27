import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class CreateTimetableShareDto {
  @ApiProperty({ enum: ['class', 'lecturer', 'summary'] })
  @IsIn(['class', 'lecturer', 'summary'])
  basis!: 'class' | 'lecturer' | 'summary';

  @ApiProperty({ enum: ['color', 'plain'] })
  @IsIn(['color', 'plain'])
  variant!: 'color' | 'plain';
}
