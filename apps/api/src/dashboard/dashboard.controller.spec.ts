import { Test, TestingModule } from '@nestjs/testing';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

describe('DashboardController', () => {
  let controller: DashboardController;
  let service: DashboardService;

  const mockDashboardService = {
    getStats: jest.fn(),
    getRoomUtilization: jest.fn(),
    getWeeklyDistribution: jest.fn(),
    getRecentActivity: jest.fn(),
    markRecentActivityRead: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [
        {
          provide: DashboardService,
          useValue: mockDashboardService,
        },
      ],
    }).compile();

    controller = module.get<DashboardController>(DashboardController);
    service = module.get<DashboardService>(DashboardService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getStats', () => {
    it('should return dashboard statistics', async () => {
      const mockStats = {
        totalCourses: 50,
        totalLecturers: 25,
        totalRooms: 15,
        scheduledSessions: 120,
        latestBestCost: 13.9585,
        latestHardViolations: 0,
        latestSoftViolations: 183,
        latestTotalViolations: 183,
        latestOptimizationName: 'Optimization 21/4/2026 - 2',
        latestOptimizationCreatedAt: new Date('2026-04-21T03:02:27Z'),
        semester: 'Semester Genap 2025/2026',
      };

      mockDashboardService.getStats.mockResolvedValue(mockStats);

      const result = await controller.getStats();

      expect(result).toEqual(mockStats);
      expect(service.getStats).toHaveBeenCalled();
    });

    it('should handle stats without fitness score', async () => {
      const mockStats = {
        totalCourses: 50,
        totalLecturers: 25,
        totalRooms: 15,
        scheduledSessions: 120,
        semester: 'Semester Genap 2025/2026',
      };

      mockDashboardService.getStats.mockResolvedValue(mockStats);

      const result = await controller.getStats();

      expect(result.latestBestCost).toBeUndefined();
    });
  });

  describe('getRoomUtilization', () => {
    it('should return room utilization data', async () => {
      const mockUtilization = {
        averageUtilization: 73,
        rooms: [
          {
            id: '1',
            code: 'R101',
            name: 'Room 101',
            utilizationPercentage: 80,
            scheduledHours: 58,
            totalHours: 72,
          },
          {
            id: '2',
            code: 'R102',
            name: 'Room 102',
            utilizationPercentage: 65,
            scheduledHours: 47,
            totalHours: 72,
          },
        ],
      };

      mockDashboardService.getRoomUtilization.mockResolvedValue(
        mockUtilization,
      );

      const result = await controller.getRoomUtilization();

      expect(result).toEqual(mockUtilization);
      expect(result.averageUtilization).toBe(73);
      expect(result.rooms).toHaveLength(2);
    });
  });

  describe('getWeeklyDistribution', () => {
    it('should return weekly distribution', async () => {
      const mockDistribution = {
        days: [
          { day: 'Senin', sessionsCount: 10, totalHours: 25 },
          { day: 'Selasa', sessionsCount: 8, totalHours: 20 },
          { day: 'Rabu', sessionsCount: 12, totalHours: 30 },
          { day: 'Kamis', sessionsCount: 9, totalHours: 22 },
          { day: 'Jumat', sessionsCount: 11, totalHours: 27 },
          { day: 'Sabtu', sessionsCount: 6, totalHours: 15 },
        ],
      };

      mockDashboardService.getWeeklyDistribution.mockResolvedValue(
        mockDistribution,
      );

      const result = await controller.getWeeklyDistribution();

      expect(result).toEqual(mockDistribution);
      expect(result.days).toHaveLength(6);
      expect(result.days[0].day).toBe('Senin');
    });
  });

  describe('getRecentActivity', () => {
    it('should return recent activities with default pagination', async () => {
      const mockActivity = {
        activities: [
          {
            id: '1',
            type: 'OPTIMIZATION_COMPLETED',
            description: 'Optimization completed with 87% fitness',
            timestamp: new Date(),
            metadata: { score: 87 },
          },
        ],
        unreadCount: 1,
        hasMore: false,
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
        },
      };

      mockDashboardService.getRecentActivity.mockResolvedValue(mockActivity);

      const result = await controller.getRecentActivity({ session: { user: { id: 'user-1' } } } as any);

      expect(result).toEqual(mockActivity);
      expect(service.getRecentActivity).toHaveBeenCalledWith('user-1', 1, 10);
    });

    it('should handle custom pagination parameters', async () => {
      const mockActivity = {
        activities: [],
        unreadCount: 0,
        hasMore: false,
        pagination: {
          page: 2,
          limit: 5,
          total: 0,
        },
      };

      mockDashboardService.getRecentActivity.mockResolvedValue(mockActivity);

      const result = await controller.getRecentActivity({ session: { user: { id: 'user-1' } } } as any, '2', '5');

      expect(service.getRecentActivity).toHaveBeenCalledWith('user-1', 2, 5);
      expect(result.pagination.page).toBe(2);
      expect(result.pagination.limit).toBe(5);
    });

    it('should parse string query parameters to numbers', async () => {
      mockDashboardService.getRecentActivity.mockResolvedValue({
        activities: [],
        unreadCount: 0,
        hasMore: false,
        pagination: { page: 3, limit: 20, total: 0 },
      });

      await controller.getRecentActivity({ session: { user: { id: 'user-1' } } } as any, '3', '20');

      expect(service.getRecentActivity).toHaveBeenCalledWith('user-1', 3, 20);
    });
  });
});
