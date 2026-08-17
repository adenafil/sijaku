import { Test, TestingModule } from '@nestjs/testing';
import { DashboardService } from './dashboard.service';
import { ActivityType } from '@sijaku/database';
import { SettingsService } from '../settings/settings.service';
import { ActivityLogService } from '../common/activity-log.service';
import { activityTypeToEntityType } from '../common/activity-log.helpers';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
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
    notificationCursor: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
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
  const mockActivityLogService = {
    logActivity: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        {
          provide: SettingsService,
          useValue: mockSettingsService,
        },
        {
          provide: ActivityLogService,
          useValue: mockActivityLogService,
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

    (prisma.$transaction as jest.Mock).mockImplementation(
      async (callback: any) => callback(prisma),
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
      expect(prisma.scheduleEntry.count).toHaveBeenCalledWith({
        where: {
          versionId: 'version-default',
          optimizationId: 'opt-1',
        },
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

      expect(result.scheduledSessions).toBe(0);
      expect(result.latestBestCost).toBeUndefined();
      expect(result.latestHardViolations).toBeUndefined();
      expect(result.latestSoftViolations).toBeUndefined();
      expect(result.latestTotalViolations).toBeUndefined();
      expect(prisma.scheduleEntry.count).not.toHaveBeenCalled();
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
    it('should return room utilization data from the latest completed optimization', async () => {
      const mockRooms = [
        {
          id: '1',
          code: 'R101',
          name: 'Room 101',
        },
        {
          id: '2',
          code: 'R102',
          name: 'Room 102',
        },
      ];
      const mockSchedules = [
        {
          roomId: '1',
          startSlot: 1,
          duration: 2,
          startTime: '07:30',
          endTime: '09:10',
        },
        {
          roomId: '1',
          startSlot: 5,
          duration: 2,
          startTime: '10:50',
          endTime: '13:20',
        },
        {
          roomId: '2',
          startSlot: 15,
          duration: 3,
          startTime: '18:30',
          endTime: '21:00',
        },
      ];

      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue({
        id: 'opt-latest',
        versionId: 'version-default',
      });
      (prisma.room.findMany as jest.Mock).mockResolvedValue(mockRooms);
      (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue(
        mockSchedules,
      );

      const result = await service.getRoomUtilization();

      expect(prisma.scheduleEntry.findMany).toHaveBeenCalledWith({
        where: {
          versionId: 'version-default',
          optimizationId: 'opt-latest',
        },
        select: {
          roomId: true,
          startSlot: true,
          duration: true,
          startTime: true,
          endTime: true,
        },
      });
      expect(result).toHaveProperty('averageUtilization');
      expect(result).toHaveProperty('rooms');
      expect(result.rooms).toHaveLength(2);
      expect(result.rooms[0]).toHaveProperty('utilizationPercentage');
      expect(result.rooms[0]).toHaveProperty('scheduledHours');
      expect(result.rooms[0]?.scheduledHours).toBe(4.2);
      expect(result.rooms[0]?.totalHours).toBe(81);
      expect(result.rooms[0]?.utilizationPercentage).toBe(5);
      expect(result.rooms[1]?.scheduledHours).toBe(2.5);
      expect(result.rooms[1]?.utilizationPercentage).toBe(3);
      expect(result.averageUtilization).toBe(4);
    });

    it('should return zero utilization when no rooms exist', async () => {
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue({
        id: 'opt-latest',
        versionId: 'version-default',
      });
      (prisma.room.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.getRoomUtilization();

      expect(result.averageUtilization).toBe(0);
      expect(result.rooms).toEqual([]);
    });

    it('should return zeroed room utilization when no completed optimization exists', async () => {
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
        null,
      );
      (prisma.room.findMany as jest.Mock).mockResolvedValue([
        {
          id: '1',
          code: 'R101',
          name: 'Room 101',
        },
      ]);

      const result = await service.getRoomUtilization();

      expect(prisma.scheduleEntry.findMany).not.toHaveBeenCalled();
      expect(result.averageUtilization).toBe(0);
      expect(result.rooms).toEqual([
        {
          id: '1',
          code: 'R101',
          name: 'Room 101',
          utilizationPercentage: 0,
          scheduledHours: 0,
          totalHours: 81,
        },
      ]);
    });
  });

  describe('getWeeklyDistribution', () => {
    it('should return weekly distribution of sessions from the latest completed optimization', async () => {
      const mockSchedules = [
        { day: 'MONDAY', duration: 2 },
        { day: 'MONDAY', duration: 3 },
        { day: 'TUESDAY', duration: 2 },
        { day: 'WEDNESDAY', duration: 4 },
      ];

      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue({
        id: 'opt-latest',
        versionId: 'version-default',
      });
      (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue(
        mockSchedules,
      );

      const result = await service.getWeeklyDistribution();

      expect(prisma.scheduleEntry.findMany).toHaveBeenCalledWith({
        where: {
          versionId: 'version-default',
          optimizationId: 'opt-latest',
        },
        select: {
          day: true,
          duration: true,
        },
      });
      expect(result).toHaveProperty('days');
      expect(result.days).toHaveLength(6); // Mon-Sat

      const mondayData = result.days.find((d) => d.day === 'Senin');
      expect(mondayData).toBeDefined();
      expect(mondayData?.sessionsCount).toBe(2);
      expect(mondayData?.totalHours).toBe(5);
    });

    it('should return zero weekly distribution when no completed optimization exists', async () => {
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
        null,
      );

      const result = await service.getWeeklyDistribution();

      expect(prisma.scheduleEntry.findMany).not.toHaveBeenCalled();
      expect(result.days).toEqual([
        { day: 'Senin', sessionsCount: 0, totalHours: 0 },
        { day: 'Selasa', sessionsCount: 0, totalHours: 0 },
        { day: 'Rabu', sessionsCount: 0, totalHours: 0 },
        { day: 'Kamis', sessionsCount: 0, totalHours: 0 },
        { day: 'Jumat', sessionsCount: 0, totalHours: 0 },
        { day: 'Sabtu', sessionsCount: 0, totalHours: 0 },
      ]);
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
      (prisma.notificationCursor.findUnique as jest.Mock).mockResolvedValue({
        lastReadAt: new Date('2026-04-23T00:00:00Z'),
      });

      const result = await service.getRecentActivity('user-1', 1, 10);

      expect(result).toHaveProperty('activities');
      expect(result).toHaveProperty('pagination');
      expect(result).toHaveProperty('unreadCount');
      expect(result).toHaveProperty('hasMore');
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
      (prisma.notificationCursor.findUnique as jest.Mock).mockResolvedValue(
        null,
      );

      const result = await service.getRecentActivity(null);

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
      (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
        null,
      );

      const result = await service.getLatestOptimizationProgress();

      expect(result).toEqual({
        optimizationId: null,
        optimizationName: undefined,
        history: [],
      });
    });
  });

  describe('logActivity', () => {
    it('should delegate activity creation to ActivityLogService', async () => {
      const mockActivity = {
        id: '1',
        userId: 'user1',
        type: ActivityType.COURSE_CREATED,
        description: 'Created new course',
        metadata: { courseId: '123' },
      };

      mockActivityLogService.logActivity.mockResolvedValue(mockActivity);

      const result = await service.logActivity(
        'user1',
        ActivityType.COURSE_CREATED,
        'Created new course',
        { courseId: '123' },
      );

      expect(result).toEqual(mockActivity);
      expect(mockActivityLogService.logActivity).toHaveBeenCalledWith(
        'user1',
        ActivityType.COURSE_CREATED,
        'Created new course',
        { courseId: '123' },
      );
    });

    it('should handle null userId', async () => {
      const mockActivity = {
        id: '1',
        userId: null,
        type: ActivityType.SYSTEM_ERROR,
        description: 'System error occurred',
        metadata: {},
      };

      mockActivityLogService.logActivity.mockResolvedValue(mockActivity);

      const result = await service.logActivity(
        null,
        ActivityType.SYSTEM_ERROR,
        'System error occurred',
      );

      expect(result.userId).toBeNull();
    });
  });
});

describe('activityTypeToEntityType', () => {
  it('maps auth activity types to auth', () => {
    expect(activityTypeToEntityType(ActivityType.AUTH_LOGIN)).toBe('auth');
    expect(activityTypeToEntityType(ActivityType.AUTH_LOGOUT)).toBe('auth');
    expect(activityTypeToEntityType(ActivityType.PROGRAM_STUDI_UPDATED)).toBe(
      'programStudi',
    );
  });
});
