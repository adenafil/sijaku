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

  @ApiProperty({ description: 'Scheduled wall-clock hours for the room' })
  scheduledHours: number;

  @ApiProperty({
    description: 'Total available wall-clock hours per week based on configured schedule slots',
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

  @ApiProperty({
    description: 'Latest best/final cost from optimization',
    required: false,
  })
  latestBestCost?: number;

  @ApiProperty({
    description: 'Hard violations count from the latest completed optimization',
    required: false,
  })
  latestHardViolations?: number;

  @ApiProperty({
    description: 'Soft violations count from the latest completed optimization',
    required: false,
  })
  latestSoftViolations?: number;

  @ApiProperty({
    description: 'Total violations from the latest completed optimization',
    required: false,
  })
  latestTotalViolations?: number;

  @ApiProperty({
    description: 'Name of the latest completed optimization',
    required: false,
  })
  latestOptimizationName?: string;

  @ApiProperty({
    description: 'Creation timestamp of the latest completed optimization',
    required: false,
  })
  latestOptimizationCreatedAt?: Date;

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

  @ApiProperty({ description: 'Unread activity count for the current user' })
  unreadCount: number;

  @ApiProperty({ description: 'Whether more activities exist after this page' })
  hasMore: boolean;

  @ApiProperty({ description: 'Pagination info' })
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export class OptimizationProgressPointDto {
  @ApiProperty({ description: 'Iteration number' })
  iteration: number;

  @ApiProperty({ description: 'Current solution cost at iteration' })
  currentCost: number;

  @ApiProperty({ description: 'Best cost found up to iteration' })
  bestCost: number;

  @ApiProperty({ description: 'Current temperature', required: false })
  temperature?: number;

  @ApiProperty({ description: 'Hard violations count', required: false })
  hardViolations?: number;

  @ApiProperty({ description: 'Soft violations count', required: false })
  softViolations?: number;

  @ApiProperty({ description: 'Tabu hits count', required: false })
  tabuHits?: number;

  @ApiProperty({ description: 'Current tabu list size', required: false })
  tabuListSize?: number;

  @ApiProperty({ description: 'Accepted moves count', required: false })
  acceptedMoves?: number;

  @ApiProperty({ description: 'Rejected moves count', required: false })
  rejectedMoves?: number;

  @ApiProperty({ description: 'Total reheats count', required: false })
  totalReheats?: number;

  @ApiProperty({ description: 'Current stagnation count', required: false })
  stagnationCount?: number;

  @ApiProperty({ description: 'Optimization phase', required: false })
  phase?: string;

  @ApiProperty({ description: 'Improvement percentage', required: false })
  improvement?: number;
}

export class DashboardOptimizationProgressDto {
  @ApiProperty({ description: 'Optimization ID', required: false })
  optimizationId: string | null;

  @ApiProperty({ description: 'Optimization name', required: false })
  optimizationName?: string;

  @ApiProperty({
    description: 'Latest optimization progress points',
    type: [OptimizationProgressPointDto],
  })
  history: OptimizationProgressPointDto[];
}
