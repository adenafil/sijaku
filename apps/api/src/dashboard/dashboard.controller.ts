import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import {
  DashboardStatsDto,
  DashboardOptimizationProgressDto,
  RoomUtilizationDto,
  WeeklyDistributionDto,
  RecentActivityDto,
} from './dto/dashboard.dto';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  @ApiResponse({
    status: 200,
    description: 'Dashboard statistics',
    type: DashboardStatsDto,
  })
  async getStats(): Promise<DashboardStatsDto> {
    return this.dashboardService.getStats();
  }

  @Get('room-utilization')
  @ApiOperation({ summary: 'Get room utilization data' })
  @ApiResponse({
    status: 200,
    description: 'Room utilization statistics',
    type: RoomUtilizationDto,
  })
  async getRoomUtilization(): Promise<RoomUtilizationDto> {
    return this.dashboardService.getRoomUtilization();
  }

  @Get('weekly-distribution')
  @ApiOperation({ summary: 'Get weekly schedule distribution' })
  @ApiResponse({
    status: 200,
    description: 'Weekly distribution of sessions',
    type: WeeklyDistributionDto,
  })
  async getWeeklyDistribution(): Promise<WeeklyDistributionDto> {
    return this.dashboardService.getWeeklyDistribution();
  }

  @Get('optimization-progress')
  @ApiOperation({ summary: 'Get latest optimization progress history' })
  @ApiResponse({
    status: 200,
    description: 'Latest optimization progress history',
    type: DashboardOptimizationProgressDto,
  })
  async getLatestOptimizationProgress(): Promise<DashboardOptimizationProgressDto> {
    return this.dashboardService.getLatestOptimizationProgress();
  }

  @Get('recent-activity')
  @ApiOperation({ summary: 'Get recent activity log' })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Page number',
    type: Number,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Items per page',
    type: Number,
  })
  @ApiResponse({
    status: 200,
    description: 'Recent activities',
    type: RecentActivityDto,
  })
  async getRecentActivity(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ): Promise<RecentActivityDto> {
    return this.dashboardService.getRecentActivity(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 10,
    );
  }
}
