import { ApiProperty } from '@nestjs/swagger';

// Item DTOs (must be defined before parent DTOs that use them)

export class OptimizationRunDto {
  @ApiProperty({ description: 'Optimization ID' })
  id: string;

  @ApiProperty({ description: 'Optimization name' })
  name: string;

  @ApiProperty({ description: 'Run date' })
  createdAt: Date;

  @ApiProperty({ description: 'Number of iterations' })
  iterations: number;

  @ApiProperty({ description: 'Duration in HH:MM:SS format' })
  duration: string;

  @ApiProperty({ description: 'Fitness score percentage' })
  fitnessScore: number;
}

// Parent DTOs

export class SystemMetricsDto {
  @ApiProperty({ description: 'CPU usage percentage' })
  cpuUsage: number;

  @ApiProperty({ description: 'Memory usage details' })
  memory: {
    usedMB: number;
    totalMB: number;
    percentage: number;
  };

  @ApiProperty({ description: 'System uptime in milliseconds' })
  uptime: number;

  @ApiProperty({
    description: 'System status',
    enum: ['healthy', 'degraded', 'down'],
  })
  status: 'healthy' | 'degraded' | 'down';

  @ApiProperty({ description: 'Timestamp' })
  timestamp: Date;
}

export class PerformanceMetricsDto {
  @ApiProperty({ description: 'Average response time in milliseconds' })
  averageResponseTime: number;

  @ApiProperty({ description: 'Database queries per second' })
  databaseQueriesPerSecond: number;

  @ApiProperty({ description: 'Number of active connections' })
  activeConnections: number;

  @ApiProperty({ description: 'Cache hit rate percentage' })
  cacheHitRate: number;

  @ApiProperty({ description: 'Timestamp' })
  timestamp: Date;
}

export class OptimizationHistoryDto {
  @ApiProperty({
    description: 'Recent optimization runs',
    type: [OptimizationRunDto],
  })
  runs: OptimizationRunDto[];
}
