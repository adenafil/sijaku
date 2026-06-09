import {
  IsString,
  IsOptional,
  IsInt,
  IsEnum,
  IsBoolean,
  IsArray,
  Min,
  Max,
  ArrayMinSize,
  ArrayUnique,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
export {
  BulkDeleteDto,
} from '../../common/dto/bulk-delete.dto';

export enum CourseJenis {
  WAJIB = 'WAJIB',
  PILIHAN = 'PILIHAN',
}

export enum ClassType {
  PAGI = 'PAGI',
  SORE = 'SORE',
}

export class CourseClassAudienceDto {
  @ApiProperty({
    description: 'Program studi ID for this class audience',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  prodiId: string;

  @ApiProperty({ description: 'Class name', example: 'IF-3A' })
  @IsString()
  className: string;
}

export class CreateCourseDto {
  @ApiProperty({
    description: 'Ordered class audiences for this shared course',
    type: [CourseClassAudienceDto],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CourseClassAudienceDto)
  classes: CourseClassAudienceDto[];

  @ApiProperty({ description: 'Course code', example: 'INF101' })
  @IsString()
  code: string;

  @ApiProperty({
    description: 'Course name',
    example: 'Introduction to Programming',
  })
  @IsString()
  name: string;

  @ApiProperty({ description: 'Number of credits (SKS)', example: 3 })
  @IsInt()
  @Min(1)
  @Max(6)
  sks: number;

  @ApiPropertyOptional({
    description: 'Course type',
    enum: CourseJenis,
    default: CourseJenis.WAJIB,
  })
  @IsOptional()
  @IsEnum(CourseJenis)
  jenis?: CourseJenis;

  @ApiProperty({ description: 'Number of students', example: 40 })
  @IsInt()
  @Min(1)
  peserta: number;

  @ApiPropertyOptional({
    description: 'Class schedule type',
    enum: ClassType,
    default: ClassType.PAGI,
  })
  @IsOptional()
  @IsEnum(ClassType)
  classType?: ClassType;

  @ApiPropertyOptional({
    description: 'Whether the course should be in a lab',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  shouldOnTheLab?: boolean;
}

export class UpdateCourseDto {
  @ApiPropertyOptional({
    description: 'Ordered class audiences for this shared course',
    type: [CourseClassAudienceDto],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CourseClassAudienceDto)
  classes?: CourseClassAudienceDto[];

  @ApiPropertyOptional({ description: 'Course code', example: 'INF101' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: 'Course name',
    example: 'Introduction to Programming',
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Number of credits (SKS)', example: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  sks?: number;

  @ApiPropertyOptional({ description: 'Course type', enum: CourseJenis })
  @IsOptional()
  @IsEnum(CourseJenis)
  jenis?: CourseJenis;

  @ApiPropertyOptional({ description: 'Number of students', example: 40 })
  @IsOptional()
  @IsInt()
  @Min(1)
  peserta?: number;

  @ApiPropertyOptional({ description: 'Class schedule type', enum: ClassType })
  @IsOptional()
  @IsEnum(ClassType)
  classType?: ClassType;

  @ApiPropertyOptional({ description: 'Whether the course should be in a lab' })
  @IsOptional()
  @IsBoolean()
  shouldOnTheLab?: boolean;
}

export class AssignLecturerDto {
  @ApiProperty({
    description: 'Lecturer ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsString()
  lecturerId: string;

  @ApiProperty({ description: 'Lecturer type', example: 'PRIMARY_1' })
  @IsString()
  lecturerType: string;
}

export class ReplaceCourseLecturersDto {
  @ApiProperty({
    description: 'Ordered lecturer IDs for the course',
    type: [String],
    example: ['cm8z3b1d80001abc123def456', 'cm8z3b1d80001abc123def457'],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsString({ each: true })
  lecturerIds: string[];
}

export class AssignRoomDto {
  @ApiProperty({ description: 'Room ID', example: 'cm8z3b1d80001abc123def456' })
  @IsString()
  roomId: string;
}

export class GetCoursesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by Program Studi ID',
    example: 'cm8z3b1d80001abc123def456',
  })
  @IsOptional()
  @IsString()
  prodiId?: string;

  @ApiPropertyOptional({
    description: 'Filter by course type',
    enum: CourseJenis,
  })
  @IsOptional()
  @IsEnum(CourseJenis)
  jenis?: CourseJenis;

  @ApiPropertyOptional({
    description: 'Filter by class schedule type',
    enum: ClassType,
  })
  @IsOptional()
  @IsEnum(ClassType)
  classType?: ClassType;
}
