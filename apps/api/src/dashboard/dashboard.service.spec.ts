import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { ActivityType } from '@prisma/client';
import { SettingsService } from '../settings/settings.service';

jest.mock('@sijaku/database', () => ({
  prisma: {
    course: {
      count: jest.fn(),
    },
    lecturer: {
      count: jest.fn(),
    },
    room: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    scheduleEntry: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    optimizationResult: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    optimizationIteration: {
      findMany: jest.fn(),
    },
    activityLog: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  },
}));

// Import after mock
import { prisma } from '@sijaku/database';

describe('DashboardService', () => {
  let service: DashboardService;
  const mockSettingsService = {
    getGeneralSettings: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        {
          provide: SettingsService,
          useValue: mockSettingsService,
        },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
    jest.clearAllMocks();
    mockSettingsService.getGeneralSettings.mockResolvedValue({
      academicYear: '2025/2026',
      semesterType: 'GENAP',
      semesterLabel: 'Semester Genap 2025/2026',
      pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
    });

    (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) =>
      callback(prisma),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getStats', () => {
    it('should return aggregated dashboard statistics', async () => {
      const mockCounts = {
        courses: 50,
        lecturers: 25,
        rooms: 15,
        sessions: 120,
      };

      const mockOptimization = {
        id: 'opt-1',
        name: 'Optimization 21/4/2026 - 2',
        createdAt: new Date('2026-04-21T03:02:27Z'),
        finalCost: 2500,
        hardViolations: 0,
        softViolations: 5,
      };

      (prisma.course.count as jest.Mock).mockResolvedValue(mockCounts.courses);
      (prisma.lecturer.count as jest.Mock).mockResolvedValue(
        mockCounts.lecturers,
      );
      (prisma.room.count as jest.Mock).mockResolvedValue(mockCounts.rooms);
      (prisma.scheduleEntry.count as jest.Mock).mockResolvedValue(
        mockCounts.sessions,
      );
      (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
        mockOptimization,
      );

      const result = await service.getStats();

      expect(result).toEqual({
        totalCourses: mockCounts.courses,
        totalLecturers: mockCounts.lecturers,
        totalRooms: mockCounts.rooms,
        scheduledSessions: mockCounts.sessions,
        latestBestCost: 2500,
        latestHardViolations: 0,
        latestSoftViolations: 5,
        latestTotalViolations: 5,
        latestOptimizationName: 'Optimization 21/4/2026 - 2',
        latestOptimizationCreatedAt: new Date('2026-04-21T03:02:27Z'),
        semester: 'Semester Genap 2025/2026',
      });
      expect(mockSettingsService.getGeneralSettings).toHaveBeenCalled();
    });

    it('should handle case when no optimization exists', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(10);
      (prisma.lecturer.count as jest.Mock).mockResolvedValue(5);
      (prisma.room.count as jest.Mock).mockResolvedValue(3);
      (prisma.scheduleEntry.count as jest.Mock).mockResolvedValue(20);
      (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
        null,
      );

      const result = await service.getStats();

      expect(result.latestBestCost).toBeUndefined();
      expect(result.latestHardViolations).toBeUndefined();
      expect(result.latestSoftViolations).toBeUndefined();
      expect(result.latestTotalViolations).toBeUndefined();
    });

    it('should expose total violations when latest optimization has only hard violations', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(10);
      (prisma.lecturer.count as jest.Mock).mockResolvedValue(5);
      (prisma.room.count as jest.Mock).mockResolvedValue(3);
      (prisma.scheduleEntry.count as jest.Mock).mockResolvedValue(20);
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue({
        id: 'opt-hard',
        name: 'Latest hard-only run',
        createdAt: new Date('2026-04-22T00:00:00Z'),
        finalCost: 42.1234,
        hardViolations: 1,
        softViolations: 0,
      });

      const result = await service.getStats();

      expect(result.latestBestCost).toBe(42.1234);
      expect(result.latestHardViolations).toBe(1);
      expect(result.latestSoftViolations).toBe(0);
      expect(result.latestTotalViolations).toBe(1);
    });

    it('should expose zero total violations when latest optimization is clean', async () => {
      (prisma.course.count as jest.Mock).mockResolvedValue(10);
      (prisma.lecturer.count as jest.Mock).mockResolvedValue(5);
      (prisma.room.count as jest.Mock).mockResolvedValue(3);
      (prisma.scheduleEntry.count as jest.Mock).mockResolvedValue(20);
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue({
        id: 'opt-clean',
        name: 'Latest clean run',
        createdAt: new Date('2026-04-23T00:00:00Z'),
        finalCost: 13.9585,
        hardViolations: 0,
        softViolations: 0,
      });

      const result = await service.getStats();

      expect(result.latestBestCost).toBe(13.9585);
      expect(result.latestHardViolations).toBe(0);
      expect(result.latestSoftViolations).toBe(0);
      expect(result.latestTotalViolations).toBe(0);
    });
  });

  describe('getRoomUtilization', () => {
    it('should return room utilization data', async () => {
      const mockRooms = [
        {
          id: '1',
          code: 'R101',
          name: 'Room 101',
          scheduleEntries: [{ duration: 2 }, { duration: 3 }],
        },
        {
          id: '2',
          code: 'R102',
          name: 'Room 102',
          scheduleEntries: [{ duration: 4 }],
        },
      ];

      (prisma.room.findMany as jest.Mock).mockResolvedValue(mockRooms);

      const result = await service.getRoomUtilization();

      expect(result).toHaveProperty('averageUtilization');
      expect(result).toHaveProperty('rooms');
      expect(result.rooms).toHaveLength(2);
      expect(result.rooms[0]).toHaveProperty('utilizationPercentage');
      expect(result.rooms[0]).toHaveProperty('scheduledHours');
    });

    it('should return zero utilization when no rooms exist', async () => {
      (prisma.room.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getRoomUtilization();

      expect(result.averageUtilization).toBe(0);
      expect(result.rooms).toEqual([]);
    });
  });

  describe('getWeeklyDistribution', () => {
    it('should return weekly distribution of sessions', async () => {
      const mockSchedules = [
        { day: 'MONDAY', duration: 2 },
        { day: 'MONDAY', duration: 3 },
        { day: 'TUESDAY', duration: 2 },
        { day: 'WEDNESDAY', duration: 4 },
      ];

      (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue(
        mockSchedules,
      );

      const result = await service.getWeeklyDistribution();

      expect(result).toHaveProperty('days');
      expect(result.days).toHaveLength(6); // Mon-Sat

      const mondayData = result.days.find((d) => d.day === 'Senin');
      expect(mondayData).toBeDefined();
      expect(mondayData?.sessionsCount).toBe(2);
      expect(mondayData?.totalHours).toBe(5);
    });
  });

  describe('getRecentActivity', () => {
    it('should return paginated recent activities', async () => {
      const mockActivities = [
        {
          id: '1',
          type: ActivityType.OPTIMIZATION_COMPLETED,
          description: 'Optimization completed',
          createdAt: new Date(),
          metadata: { score: 95 },
          user: { id: '1', name: 'Admin' },
        },
        {
          id: '2',
          type: ActivityType.COURSE_CREATED,
          description: 'New course added',
          createdAt: new Date(),
          metadata: null,
          user: null,
        },
      ];

      (prisma.activityLog.findMany as jest.Mock).mockResolvedValue(
        mockActivities,
      );
      (prisma.activityLog.count as jest.Mock).mockResolvedValue(2);

      const result = await service.getRecentActivity(1, 10);

      expect(result).toHaveProperty('activities');
      expect(result).toHaveProperty('pagination');
      expect(result.activities).toHaveLength(2);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 2,
      });
    });

    it('should handle empty activity log', async () => {
      (prisma.activityLog.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.activityLog.count as jest.Mock).mockResolvedValue(0);

      const result = await service.getRecentActivity();

      expect(result.activities).toEqual([]);
      expect(result.pagination.total).toBe(0);
    });
  });

  describe('getLatestOptimizationProgress', () => {
    it('should return mapped progress history from latest completed optimization', async () => {
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue({
        id: 'opt-1',
        name: 'Latest run',
        iterationsData: [
          {
            iteration: 0,
            cost: '173357.9593',
            bestCost: '173357.9593',
            temperature: '100000',
            hardViolations: 14,
            softViolations: 303,
            tabuHits: 0,
            tabuListSize: 0,
            acceptedMoves: 0,
            rejectedMoves: 0,
            totalReheats: 0,
            stagnationCount: 0,
            phase: 'phase1',
            improvement: '0',
          },
          {
            iteration: 200,
            cost: '80025.4846',
            bestCost: '80025.4846',
            temperature: '92633.5192',
            hardViolations: 4,
            softViolations: 344,
            tabuHits: 47,
            tabuListSize: 70,
            acceptedMoves: 102,
            rejectedMoves: 51,
            totalReheats: 0,
            stagnationCount: 9,
            phase: 'phase1',
            improvement: '53.84',
          },
        ],
      });

      const result = await service.getLatestOptimizationProgress();

      expect(result.optimizationId).toBe('opt-1');
      expect(result.history).toHaveLength(2);
      expect(result.history[0]).toEqual({
        iteration: 0,
        currentCost: 173357.9593,
        bestCost: 173357.9593,
        temperature: 100000,
        hardViolations: 14,
        softViolations: 303,
        tabuHits: 0,
        tabuListSize: 0,
        acceptedMoves: 0,
        rejectedMoves: 0,
        totalReheats: 0,
        stagnationCount: 0,
        phase: 'phase1',
        improvement: 0,
      });
    });

    it('should return empty history when no optimization is found', async () => {
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(null);

      const result = await service.getLatestOptimizationProgress();

      expect(result).toEqual({
        optimizationId: null,
        optimizationName: undefined,
        history: [],
      });
    });
  });

  describe('logActivity', () => {
    it('should create a new activity log entry', async () => {
      const mockActivity = {
        id: '1',
        userId: 'user1',
        type: ActivityType.COURSE_CREATED,
        description: 'Created new course',
        metadata: { courseId: '123' },
      };

      (prisma.activityLog.create as jest.Mock).mockResolvedValue(mockActivity);
      (prisma.activityLog.count as jest.Mock).mockResolvedValue(1);

      const result = await service.logActivity(
        'user1',
        ActivityType.COURSE_CREATED,
        'Created new course',
        { courseId: '123' },
      );

      expect(result).toEqual(mockActivity);
      expect(prisma.activityLog.create).toHaveBeenCalledWith({
        data: {
          userId: 'user1',
          type: ActivityType.COURSE_CREATED,
          description: 'Created new course',
          metadata: { courseId: '123' },
        },
      });
      expect(prisma.activityLog.deleteMany).not.toHaveBeenCalled();
    });

    it('should handle null userId', async () => {
      const mockActivity = {
        id: '1',
        userId: null,
        type: ActivityType.SYSTEM_ERROR,
        description: 'System error occurred',
        metadata: {},
      };

      (prisma.activityLog.create as jest.Mock).mockResolvedValue(mockActivity);
      (prisma.activityLog.count as jest.Mock).mockResolvedValue(1);

      const result = await service.logActivity(
        null,
        ActivityType.SYSTEM_ERROR,
        'System error occurred',
      );

      expect(result.userId).toBeNull();
    });

    it('should delete oldest rows when retention limit is exceeded', async () => {
      const mockActivity = {
        id: 'new-id',
        userId: 'user1',
        type: ActivityType.COURSE_UPDATED,
        description: 'Updated course',
        metadata: {},
      };

      (prisma.activityLog.create as jest.Mock).mockResolvedValue(mockActivity);
      (prisma.activityLog.count as jest.Mock).mockResolvedValue(1011);
      (prisma.activityLog.findMany as jest.Mock).mockResolvedValue(
        Array.from({ length: 11 }, (_, idx) => ({ id: `old-${idx}` })),
      );

      await service.logActivity(
        'user1',
        ActivityType.COURSE_UPDATED,
        'Updated course',
      );

      expect(prisma.activityLog.deleteMany).toHaveBeenCalledWith({
        where: {
          id: {
            in: Array.from({ length: 11 }, (_, idx) => `old-${idx}`),
          },
        },
      });
    });
  });
});
