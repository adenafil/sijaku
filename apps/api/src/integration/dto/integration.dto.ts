import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DayOfWeek, RoomLocation, RoomType, SemesterType } from '@sijaku/database';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional, IsString } from 'class-validator';

export class IntegrationSettingsDto {
  @ApiProperty({ example: true })
  hasActiveKey: boolean;

  @ApiPropertyOptional({ example: 'sk_sijaku_ABCD12...WXYZ' })
  keyPreview: string | null;

  @ApiPropertyOptional({ example: 'sk_sijaku_ABCD12' })
  keyPrefix: string | null;

  @ApiPropertyOptional({ example: 'WXYZ' })
  keyLastFour: string | null;

  @ApiPropertyOptional({ example: '2026-06-06T08:00:00.000Z' })
  keyCreatedAt: Date | null;

  @ApiPropertyOptional({ example: '2026-06-06T08:15:00.000Z' })
  keyLastUsedAt: Date | null;
}

export class RegenerateIntegrationApiKeyResponseDto extends IntegrationSettingsDto {
  @ApiProperty({ example: 'sk_sijaku_h-P-Lm8qQdl8M7Y7m2fAk58mlon4K4rmQ0DpBjeWf0o' })
  apiKey: string;
}

export class IntegrationSchedulesQueryDto {
  @ApiPropertyOptional({
    example: 'opt-1',
    description:
      'Optional optimization result ID. Omit to resolve the latest completed optimization.',
  })
  @IsOptional()
  @IsString()
  optimizationId?: string;

  @ApiPropertyOptional({
    enum: DayOfWeek,
    example: 'sunday',
    description:
      'Optional day filter. English day names are accepted case-insensitively.',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsOptional()
  @IsEnum(DayOfWeek)
  day?: DayOfWeek;
}

export class IntegrationScheduleItemDto {
  @ApiProperty({ example: 'version-1' })
  versionId: string;

  @ApiProperty({ example: '2025/2026' })
  academicYear: string;

  @ApiProperty({ enum: SemesterType, example: SemesterType.GENAP })
  semesterType: SemesterType;

  @ApiProperty({ example: 'opt-1' })
  optimizationId: string;

  @ApiProperty({ enum: DayOfWeek, example: DayOfWeek.MONDAY })
  day: DayOfWeek;

  @ApiProperty({ example: 'Monday' })
  dayLabel: string;

  @ApiProperty({ example: 1 })
  startSlot: number;

  @ApiProperty({ example: 3 })
  duration: number;

  @ApiProperty({ example: '07:30' })
  startTime: string;

  @ApiProperty({ example: '10:00' })
  endTime: string;

  @ApiProperty({ example: '07:30-10:00' })
  timeRange: string;

  @ApiProperty({ example: 'room-1' })
  roomId: string;

  @ApiProperty({ example: 'R301' })
  roomCode: string;

  @ApiProperty({ example: 'Ruang 301' })
  roomName: string;

  @ApiProperty({ example: 40 })
  roomCapacity: number;

  @ApiProperty({ enum: RoomLocation, example: RoomLocation.A })
  roomLocation: RoomLocation;

  @ApiProperty({ enum: RoomType, example: RoomType.THEORY })
  roomType: RoomType;

  @ApiProperty({ example: 'course-1' })
  courseId: string;

  @ApiProperty({ example: 'IF13AL13' })
  courseCode: string;

  @ApiProperty({ example: 'Algoritma dan Pemrograman' })
  courseName: string;

  @ApiProperty({ example: 'IF-1A' })
  classLabel: string;

  @ApiProperty({ example: 35 })
  participantCount: number;

  @ApiPropertyOptional({ example: 'GS13RG02' })
  sourceCourseCode: string | null;

  @ApiProperty({ example: 'lecturer-1' })
  lecturerId: string;

  @ApiProperty({ example: 'NGT' })
  lecturerCode: string;

  @ApiProperty({ example: 'Nugroho Triarso' })
  lecturerName: string;

  @ApiPropertyOptional({ example: 'NGT' })
  sourceLecturerCode: string | null;

  @ApiProperty({ example: 'prodi-1' })
  programStudiId: string;

  @ApiProperty({ example: 'IF' })
  programStudiCode: string;

  @ApiProperty({ example: 'Informatika' })
  programStudiName: string;

  @ApiPropertyOptional({ example: 'G4-R3' })
  sourceRoomCode: string | null;

  @ApiProperty({ example: true })
  isOptimized: boolean;

  @ApiProperty({ example: false })
  isManualEdit: boolean;
}
