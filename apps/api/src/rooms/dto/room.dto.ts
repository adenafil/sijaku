import {
  IsString,
  IsOptional,
  IsInt,
  IsEnum,
  IsBoolean,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
export {
  BulkDeleteDto,
} from '../../common/dto/bulk-delete.dto';

export enum RoomType {
  THEORY = 'THEORY',
  LAB_MULTIMEDIA = 'LAB_MULTIMEDIA',
}

export enum RoomLocation {
  A = 'A',
  B = 'B',
}

export class CreateRoomDto {
  @ApiProperty({ description: 'Room code', example: 'R101' })
  @IsString()
  code: string;

  @ApiProperty({
    description: 'Room name',
    example: 'Room 101 - Multimedia Lab',
  })
  @IsString()
  name: string;

  @ApiPropertyOptional({
    description: 'Room type',
    enum: RoomType,
    default: RoomType.THEORY,
  })
  @IsOptional()
  @IsEnum(RoomType)
  type?: RoomType;

  @ApiProperty({ description: 'Room campus location', enum: RoomLocation, example: RoomLocation.B })
  @IsEnum(RoomLocation)
  location: RoomLocation;

  @ApiProperty({ description: 'Room capacity', example: 40 })
  @IsInt()
  @Min(1)
  capacity: number;

  @ApiPropertyOptional({
    description: 'Whether the room is active',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateRoomDto {
  @ApiPropertyOptional({ description: 'Room code', example: 'R101' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'Room name',
    example: 'Room 101 - Multimedia Lab',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Room type', enum: RoomType })
  @IsOptional()
  @IsEnum(RoomType)
  type?: RoomType;

  @ApiPropertyOptional({ description: 'Room campus location', enum: RoomLocation })
  @IsOptional()
  @IsEnum(RoomLocation)
  location?: RoomLocation;

  @ApiPropertyOptional({ description: 'Room capacity', example: 40 })
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @ApiPropertyOptional({ description: 'Whether the room is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
