import { DayOfWeek } from '@sijaku/database';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsInt,
  IsEnum,
  IsBoolean,
  IsArray,
  ValidateNested,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateScheduleDto {
  @ApiProperty({
    description: 'Course ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  courseId: string;

  @ApiProperty({
    description: 'Lecturer ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  lecturerId: string;

  @ApiProperty({
    description: 'Room ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  roomId: string;

  @ApiProperty({
    description: 'Day of week',
    enum: DayOfWeek,
    example: 'MONDAY',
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
    description: 'Duration in slots (1-4, represents 50-200 minutes)',
    example: 2,
    minimum: 1,
    maximum: 4,
  })
  @IsInt()
  @Min(1)
  @Max(4)
  duration: number;

  @ApiPropertyOptional({
    description: 'Whether this entry is from optimization',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isOptimized?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this entry was manually edited',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isManualEdit?: boolean;

  @ApiPropertyOptional({
    description: 'Optimization result ID (if from optimization)',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  optimizationId?: string;
}

export class UpdateScheduleDto {
  @ApiPropertyOptional({
    description: 'Course ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({
    description: 'Lecturer ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  lecturerId?: string;

  @ApiPropertyOptional({
    description: 'Room ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({
    description: 'Day of week',
    enum: DayOfWeek,
    example: 'MONDAY',
  })
  @IsOptional()
  @IsEnum(DayOfWeek)
  day?: DayOfWeek;

  @ApiPropertyOptional({
    description: 'Start time slot (1-11)',
    example: 1,
    minimum: 1,
    maximum: 11,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(11)
  startSlot?: number;

  @ApiPropertyOptional({
    description: 'Duration in slots (1-4)',
    example: 2,
    minimum: 1,
    maximum: 4,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  duration?: number;

  @ApiPropertyOptional({
    description: 'Whether this entry is from optimization',
  })
  @IsOptional()
  @IsBoolean()
  isOptimized?: boolean;

  @ApiPropertyOptional({
    description: 'Whether this entry was manually edited',
  })
  @IsOptional()
  @IsBoolean()
  isManualEdit?: boolean;

  @ApiPropertyOptional({
    description: 'Conflict information (JSON)',
  })
  @IsOptional()
  conflictInfo?: any;
}

export class CheckConflictDto {
  @ApiProperty({
    description: 'Course ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  courseId: string;

  @ApiProperty({
    description: 'Lecturer ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  lecturerId: string;

  @ApiProperty({
    description: 'Room ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  roomId: string;

  @ApiProperty({
    description: 'Day of week',
    enum: DayOfWeek,
    example: 'MONDAY',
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
    description: 'Duration in slots (1-4)',
    example: 2,
    minimum: 1,
    maximum: 4,
  })
  @IsInt()
  @Min(1)
  @Max(4)
  duration: number;

  @ApiPropertyOptional({
    description: 'Exclude this schedule ID from conflict check (for updates)',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  excludeId?: string;
}

export class ConflictResultDto {
  @ApiProperty({ description: 'Whether there are conflicts' })
  hasConflict: boolean;

  @ApiProperty({ description: 'List of conflicts found', type: [Object] })
  conflicts: ConflictDetail[];
}

export class ConflictDetail {
  @ApiProperty({ description: 'Type of conflict' })
  type: 'LECTURER' | 'ROOM' | 'PRODI';

  @ApiProperty({ description: 'Description of the conflict' })
  description: string;

  @ApiProperty({ description: 'Conflicting schedule entry' })
  conflictingEntry: any;
}

export class ScheduleFiltersDto {
  @ApiPropertyOptional({
    description: 'Filter by course ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({
    description: 'Filter by lecturer ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  lecturerId?: string;

  @ApiPropertyOptional({
    description: 'Filter by room ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({
    description: 'Filter by day',
    enum: DayOfWeek,
    example: 'MONDAY',
  })
  @IsOptional()
  @IsEnum(DayOfWeek)
  day?: DayOfWeek;

  @ApiPropertyOptional({
    description: 'Filter by optimization result ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  optimizationId?: string;

  @ApiPropertyOptional({
    description: 'Filter by whether entry is from optimization',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isOptimized?: boolean;
}

export class ValidateScheduleChangeDataDto {
  @ApiPropertyOptional({ description: 'Course ID' })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Lecturer ID' })
  @IsOptional()
  @IsString()
  lecturerId?: string;

  @ApiPropertyOptional({ description: 'Room ID' })
  @IsOptional()
  @IsString()
  roomId?: string;

  @ApiPropertyOptional({ description: 'Day of week', enum: DayOfWeek })
  @IsOptional()
  @IsEnum(DayOfWeek)
  day?: DayOfWeek;

  @ApiPropertyOptional({ description: 'Start slot (1-17)', minimum: 1, maximum: 17 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(17)
  startSlot?: number;

  @ApiPropertyOptional({ description: 'Duration in slots (1-4)', minimum: 1, maximum: 4 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(4)
  duration?: number;

  @ApiPropertyOptional({ description: 'Placement issue resolved by this draft create' })
  @IsOptional()
  @IsString()
  repairIssueId?: string;
}

export class ValidateScheduleChangeDto {
  @ApiProperty({ enum: ['create', 'update', 'delete'] })
  @IsString()
  @IsIn(['create', 'update', 'delete'])
  action: 'create' | 'update' | 'delete';

  @ApiPropertyOptional({ description: 'Schedule entry id for update/delete' })
  @IsOptional()
  @IsString()
  scheduleId?: string;

  @ApiPropertyOptional({ type: ValidateScheduleChangeDataDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ValidateScheduleChangeDataDto)
  data?: ValidateScheduleChangeDataDto;
}

export class ValidateScheduleWithWorkerDto {
  @ApiProperty({ description: 'Optimization ID owning the schedule set' })
  @IsString()
  optimizationId: string;

  @ApiProperty({ type: [ValidateScheduleChangeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ValidateScheduleChangeDto)
  changes: ValidateScheduleChangeDto[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  resolvedPlacementIssueIds?: string[];
}
