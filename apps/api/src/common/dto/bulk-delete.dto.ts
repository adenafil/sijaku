import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ArrayMinSize, IsArray, IsString } from 'class-validator';

export class BulkDeleteDto {
  @ApiProperty({
    description: 'Unique record IDs to delete',
    type: [String],
    example: ['cmabc123', 'cmdef456'],
  })
  @Transform(({ value }) =>
    Array.isArray(value)
      ? Array.from(
          new Set(
            value
              .filter((item): item is string => typeof item === 'string')
              .map((id) => id.trim())
              .filter(Boolean),
          ),
        )
      : value,
  )
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  ids: string[];
}
