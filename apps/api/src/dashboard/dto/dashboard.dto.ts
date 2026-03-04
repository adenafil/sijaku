import { ApiProperty } from '@nestjs/swagger';

// Item DTOs (must be defined before parent DTOs that use them)

export class RoomUtilizationItemDto {
  @ApiProperty({ description: 'Room ID' })
  id: string;

  @ApiProperty({ description: 'Room code' })
  code: string;

  @ApiProperty({ description: 'Room name' })
  name: string;

  @ApiProperty({ description: 'Utilization percentage (0-100)' })
  utilizationPercentage: number;

  @ApiProperty({ description: 'Number of scheduled hours' })
  scheduledHours: number;

  @ApiProperty({
    description: 'Total available hours (typically 12 hours/day * 6 days)',
  })
  totalHours: number;
}

export class DayDistributionDto {
  @ApiProperty({ description: 'Day of week' })
  day: string;

  @ApiProperty({ description: 'Number of sessions scheduled' })
  sessionsCount: number;

  @ApiProperty({ description: 'Total hours scheduled' })
  totalHours: number;
}

export class ActivityItemDto {
  @ApiProperty({ description: 'Activity ID' })
  id: string;

  @ApiProperty({ description: 'Activity type' })
  type: string;

  @ApiProperty({ description: 'Activity description' })
  description: string;

  @ApiProperty({ description: 'Timestamp' })
  timestamp: Date;

  @ApiProperty({ description: 'Additional metadata', required: false })
  metadata?: Record<string, any>;
}

// Parent DTOs

export class DashboardStatsDto {
  @ApiProperty({ description: 'Total number of courses' })
  totalCourses: number;

  @ApiProperty({ description: 'Total number of lecturers' })
  totalLecturers: number;

  @ApiProperty({ description: 'Total number of rooms' })
  totalRooms: number;

  @ApiProperty({ description: 'Total number of scheduled sessions' })
  scheduledSessions: number;

  @ApiProperty({ description: 'Number of schedule conflicts' })
  conflictsCount: number;

  @ApiProperty({
    description: 'Latest fitness score from optimization',
    required: false,
  })
  latestFitnessScore?: number;

  @ApiProperty({ description: 'Current semester info', required: false })
  semester?: string;
}

export class RoomUtilizationDto {
  @ApiProperty({
    description: 'Average utilization percentage across all rooms',
  })
  averageUtilization: number;

  @ApiProperty({
    description: 'Room utilization details',
    type: [RoomUtilizationItemDto],
  })
  rooms: RoomUtilizationItemDto[];
}

export class WeeklyDistributionDto {
  @ApiProperty({
    description: 'Distribution by day',
    type: [DayDistributionDto],
  })
  days: DayDistributionDto[];
}

export class RecentActivityDto {
  @ApiProperty({
    description: 'List of recent activities',
    type: [ActivityItemDto],
  })
  activities: ActivityItemDto[];

  @ApiProperty({ description: 'Pagination info' })
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}
