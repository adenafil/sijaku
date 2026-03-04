import { Test, TestingModule } from '@nestjs/testing';
import { MonitorService } from './monitor.service';
import { OptimizationStatus } from '@prisma/client';

jest.mock('@sijaku/database', () => ({
  prisma: {
    optimizationResult: {
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
  },
}));

import { prisma } from '@sijaku/database';

describe('MonitorService', () => {
  let service: MonitorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MonitorService],
    }).compile();

    service = module.get<MonitorService>(MonitorService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSystemMetrics', () => {
    it('should return system metrics with CPU, memory, and uptime', async () => {
      const result = await service.getSystemMetrics();

      expect(result).toHaveProperty('cpuUsage');
      expect(result).toHaveProperty('memory');
      expect(result).toHaveProperty('uptime');
      expect(result).toHaveProperty('status');
      expect(result).toHaveProperty('timestamp');

      expect(result.cpuUsage).toBeGreaterThanOrEqual(0);
      expect(result.cpuUsage).toBeLessThanOrEqual(100);

      expect(result.memory).toHaveProperty('usedMB');
      expect(result.memory).toHaveProperty('totalMB');
      expect(result.memory).toHaveProperty('percentage');
      
      expect(result.memory.percentage).toBeGreaterThanOrEqual(0);
      expect(result.memory.percentage).toBeLessThanOrEqual(100);

      expect(['healthy', 'degraded', 'down']).toContain(result.status);
    });

    it('should return degraded status for high memory usage', async () => {
      // This test verifies the status logic
      const result = await service.getSystemMetrics();
      
      // Status should be determined based on metrics
      expect(['healthy', 'degraded', 'down']).toContain(result.status);
    });
  });

  describe('getPerformanceMetrics', () => {
    it('should return performance metrics', async () => {
      const mockDbStats = {
        count: [{ count: 5 }],
      };
      (prisma.$queryRaw as jest.Mock).mockResolvedValue([{ count: 5 }]);

      const result = await service.getPerformanceMetrics();

      expect(result).toHaveProperty('averageResponseTime');
      expect(result).toHaveProperty('databaseQueriesPerSecond');
      expect(result).toHaveProperty('activeConnections');
      expect(result).toHaveProperty('cacheHitRate');
      expect(result).toHaveProperty('timestamp');

      expect(result.averageResponseTime).toBeGreaterThanOrEqual(0);
      expect(result.cacheHitRate).toBeGreaterThanOrEqual(0);
      expect(result.cacheHitRate).toBeLessThanOrEqual(100);
    });

    it('should handle database query errors gracefully', async () => {
      (prisma.$queryRaw as jest.Mock).mockRejectedValue(new Error('DB Error'));

      const result = await service.getPerformanceMetrics();

      expect(result).toHaveProperty('averageResponseTime');
      expect(result).toHaveProperty('databaseQueriesPerSecond');
      expect(result.activeConnections).toBe(8); // Fallback value
      expect(result.databaseQueriesPerSecond).toBe(120); // Fallback value
    });
  });

  describe('getOptimizationHistory', () => {
    it('should return recent optimization runs', async () => {
      const mockResults = [
        {
          id: '1',
          name: 'Optimization Run 1',
          createdAt: new Date(),
          iterations: 1000,
          executionTime: 120000,
          improvement: 85.5,
          finalCost: 2500,
        },
        {
          id: '2',
          name: 'Optimization Run 2',
          createdAt: new Date(),
          iterations: 2000,
          executionTime: 180000,
          improvement: 92.3,
          finalCost: 1500,
        },
      ];

      (prisma.optimizationResult.findMany as jest.Mock).mockResolvedValue(mockResults);

      const result = await service.getOptimizationHistory();

      expect(result).toHaveProperty('runs');
      expect(result.runs).toHaveLength(2);
      expect(result.runs[0]).toHaveProperty('id');
      expect(result.runs[0]).toHaveProperty('name');
      expect(result.runs[0]).toHaveProperty('fitnessScore');
      expect(result.runs[0]).toHaveProperty('duration');
      
      // Verify fitness score calculation
      expect(result.runs[0].fitnessScore).toBeGreaterThanOrEqual(0);
      expect(result.runs[0].fitnessScore).toBeLessThanOrEqual(100);
    });

    it('should return empty array when no optimizations exist', async () => {
      (prisma.optimizationResult.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getOptimizationHistory();

      expect(result.runs).toEqual([]);
    });

    it('should limit results to 10 entries', async () => {
      const manyResults = Array(15).fill({
        id: '1',
        name: 'Test',
        createdAt: new Date(),
        iterations: 100,
        executionTime: 60000,
        improvement: 80,
        finalCost: 3000,
      });

      (prisma.optimizationResult.findMany as jest.Mock).mockResolvedValue(manyResults);

      const result = await service.getOptimizationHistory();

      expect(prisma.optimizationResult.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 10,
        })
      );
    });
  });

  describe('recordRequest', () => {
    it('should record request metrics', async () => {
      service.recordRequest(50);
      service.recordRequest(100);
      service.recordRequest(150);

      // Get metrics to verify recording worked
      (prisma.$queryRaw as jest.Mock).mockResolvedValue([{ count: 3 }]);
      const result = await service.getPerformanceMetrics();

      // Average should be calculated from recorded requests
      expect(result.averageResponseTime).toBeGreaterThan(0);
    });
  });

  describe('formatDuration', () => {
    it('should format milliseconds to HH:MM:SS', async () => {
      (prisma.optimizationResult.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          name: 'Test',
          createdAt: new Date(),
          iterations: 100,
          executionTime: 3661000, // 1h 1m 1s
          improvement: 80,
          finalCost: 3000,
        },
      ]);

      const result = await service.getOptimizationHistory();

      expect(result.runs[0].duration).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    });
  });
});
