import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
} from 'class-validator';

export class BulkDeleteDto {
  @ApiProperty({
    description: 'Unique record IDs to delete',
    type: [String],
    example: ['cmabc123', 'cmdef456'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  ids: string[];
}

export class BulkDeleteItemResultDto {
  @ApiProperty({ example: 'cmabc123' })
  @IsString()
  id: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  success: boolean;

  @ApiProperty({ example: 'Record not found', required: false })
  @IsOptional()
  @IsString()
  message?: string;
}

export class BulkDeleteResultDto {
  @ApiProperty({ example: 10 })
  @IsInt()
  requested: number;

  @ApiProperty({ example: 8 })
  @IsInt()
  processed: number;

  @ApiProperty({ example: 7 })
  @IsInt()
  deleted: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  failed: number;

  @ApiProperty({ type: [BulkDeleteItemResultDto] })
  results: BulkDeleteItemResultDto[];
}
