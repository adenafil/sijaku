export interface OptimizationRun {
  id: string;
  name: string;
  createdAt: Date;
  iterations: number;
  duration: string;
  fitnessScore: number;
}

export interface SystemMetrics {
  cpuUsage: number;
  memory: {
    usedMB: number;
    totalMB: number;
    percentage: number;
  };
  uptime: number;
  status: 'healthy' | 'degraded' | 'down';
  timestamp: Date;
}

export interface PerformanceMetrics {
  averageResponseTime: number;
  databaseQueriesPerSecond: number;
  activeConnections: number;
  cacheHitRate: number;
  timestamp: Date;
}

export interface OptimizationHistory {
  runs: OptimizationRun[];
}
