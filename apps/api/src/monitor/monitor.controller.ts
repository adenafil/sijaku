import { Controller, Get } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { MonitorService } from './monitor.service';
import {
  SystemMetricsDto,
  PerformanceMetricsDto,
  OptimizationHistoryDto,
} from './dto/monitor.dto';

@ApiTags('Monitor')
@ApiBearerAuth()
@Controller('monitor')
export class MonitorController {
  constructor(private readonly monitorService: MonitorService) {}

  @Get('system-metrics')
  @ApiOperation({ summary: 'Get system metrics (CPU, Memory, Uptime)' })
  @ApiResponse({
    status: 200,
    description: 'System metrics',
    type: SystemMetricsDto,
  })
  async getSystemMetrics(): Promise<SystemMetricsDto> {
    return this.monitorService.getSystemMetrics();
  }

  @Get('performance-metrics')
  @ApiOperation({ summary: 'Get performance metrics' })
  @ApiResponse({
    status: 200,
    description: 'Performance metrics',
    type: PerformanceMetricsDto,
  })
  async getPerformanceMetrics(): Promise<PerformanceMetricsDto> {
    return this.monitorService.getPerformanceMetrics();
  }

  @Get('optimization-history')
  @ApiOperation({ summary: 'Get recent optimization history' })
  @ApiResponse({
    status: 200,
    description: 'Optimization history',
    type: OptimizationHistoryDto,
  })
  async getOptimizationHistory(): Promise<OptimizationHistoryDto> {
    return this.monitorService.getOptimizationHistory();
  }
}
