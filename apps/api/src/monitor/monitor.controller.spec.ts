import { Test, TestingModule } from '@nestjs/testing';
import { MonitorController } from './monitor.controller';
import { MonitorService } from './monitor.service';
import {
  SystemMetricsDto,
  PerformanceMetricsDto,
  OptimizationHistoryDto,
} from './dto/monitor.dto';

describe('MonitorController', () => {
  let controller: MonitorController;
  let service: MonitorService;

  const mockMonitorService = {
    getSystemMetrics: jest.fn(),
    getPerformanceMetrics: jest.fn(),
    getOptimizationHistory: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MonitorController],
      providers: [
        {
          provide: MonitorService,
          useValue: mockMonitorService,
        },
      ],
    }).compile();

    controller = module.get<MonitorController>(MonitorController);
    service = module.get<MonitorService>(MonitorService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getSystemMetrics', () => {
    it('should return system metrics', async () => {
      const mockMetrics: SystemMetricsDto = {
        cpuUsage: 24,
        memory: {
          usedMB: 512,
          totalMB: 1600,
          percentage: 32,
        },
        uptime: 16200000, // 4.5 hours in ms
        status: 'healthy',
        timestamp: new Date(),
      };

      mockMonitorService.getSystemMetrics.mockResolvedValue(mockMetrics);

      const result = await controller.getSystemMetrics();

      expect(result).toEqual(mockMetrics);
      expect(service.getSystemMetrics).toHaveBeenCalled();
      expect(result.status).toBe('healthy');
    });

    it('should handle degraded system status', async () => {
      const mockMetrics: SystemMetricsDto = {
        cpuUsage: 92,
        memory: {
          usedMB: 1500,
          totalMB: 1600,
          percentage: 94,
        },
        uptime: 3600000,
        status: 'degraded',
        timestamp: new Date(),
      };

      mockMonitorService.getSystemMetrics.mockResolvedValue(mockMetrics);

      const result = await controller.getSystemMetrics();

      expect(result.status).toBe('degraded');
    });
  });

  describe('getPerformanceMetrics', () => {
    it('should return performance metrics', async () => {
      const mockMetrics: PerformanceMetricsDto = {
        averageResponseTime: 45,
        databaseQueriesPerSecond: 120,
        activeConnections: 8,
        cacheHitRate: 94,
        timestamp: new Date(),
      };

      mockMonitorService.getPerformanceMetrics.mockResolvedValue(mockMetrics);

      const result = await controller.getPerformanceMetrics();

      expect(result).toEqual(mockMetrics);
      expect(result.averageResponseTime).toBe(45);
      expect(result.cacheHitRate).toBe(94);
    });

    it('should return metrics with zero values', async () => {
      const mockMetrics: PerformanceMetricsDto = {
        averageResponseTime: 0,
        databaseQueriesPerSecond: 0,
        activeConnections: 0,
        cacheHitRate: 0,
        timestamp: new Date(),
      };

      mockMonitorService.getPerformanceMetrics.mockResolvedValue(mockMetrics);

      const result = await controller.getPerformanceMetrics();

      expect(result.activeConnections).toBe(0);
    });
  });

  describe('getOptimizationHistory', () => {
    it('should return optimization history', async () => {
      const mockHistory: OptimizationHistoryDto = {
        runs: [
          {
            id: '1',
            name: 'Semester Ganjil 2024/2025 - Run 1',
            createdAt: new Date('2025-01-28'),
            iterations: 500,
            duration: '12:34',
            fitnessScore: 87,
          },
          {
            id: '2',
            name: 'Semester Ganjil 2024/2025 - Run 2',
            createdAt: new Date('2025-01-27'),
            iterations: 300,
            duration: '07:21',
            fitnessScore: 82,
          },
        ],
      };

      mockMonitorService.getOptimizationHistory.mockResolvedValue(mockHistory);

      const result = await controller.getOptimizationHistory();

      expect(result).toEqual(mockHistory);
      expect(result.runs).toHaveLength(2);
      expect(result.runs[0].fitnessScore).toBe(87);
    });

    it('should return empty history when no runs exist', async () => {
      const mockHistory: OptimizationHistoryDto = {
        runs: [],
      };

      mockMonitorService.getOptimizationHistory.mockResolvedValue(mockHistory);

      const result = await controller.getOptimizationHistory();

      expect(result.runs).toEqual([]);
    });

    it('should handle single optimization run', async () => {
      const mockHistory: OptimizationHistoryDto = {
        runs: [
          {
            id: '1',
            name: 'Test Run',
            createdAt: new Date(),
            iterations: 100,
            duration: '05:00',
            fitnessScore: 95,
          },
        ],
      };

      mockMonitorService.getOptimizationHistory.mockResolvedValue(mockHistory);

      const result = await controller.getOptimizationHistory();

      expect(result.runs).toHaveLength(1);
      expect(result.runs[0].fitnessScore).toBe(95);
    });
  });
});
