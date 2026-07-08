import { OptimizationStatus, SemesterType } from '@sijaku/database';
import { prisma } from '@sijaku/database';
import Redis from 'ioredis';
import { OptimizationService } from './optimization.service';
import { renderTimetablePdfHtml } from './pdf/timetable-pdf.renderer';
import { chromium } from 'playwright';
import { OptimizationPreset } from './helpers/optimization-preset.helper';

jest.mock('ioredis', () =>
  jest.fn().mockImplementation(() => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  })),
);

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    course: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    lecturer: {
      count: jest.fn(),
    },
    room: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    courseLecturer: {
      count: jest.fn(),
    },
    courseRoom: {
      count: jest.fn(),
    },
    optimizationResult: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    optimizationIteration: {
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
    optimizationPlacementIssue: {
      findMany: jest.fn(),
    },
    optimizationViolation: {
      findMany: jest.fn(),
    },
    scheduleEntry: {
      findMany: jest.fn(),
    },
  },
}));

jest.mock('./pdf/timetable-pdf.renderer', () => ({
  renderTimetablePdfHtml: jest.fn(() => '<html><body>pdf</body></html>'),
}));

jest.mock('playwright', () => ({
  chromium: {
    launch: jest.fn(),
  },
}));

describe('OptimizationService', () => {
  const redisInstance = (Redis as unknown as jest.Mock).mock.results[0].value;
  const mockRedisGet = redisInstance.get as jest.Mock;
  const mockRedisSet = redisInstance.set as jest.Mock;
  const mockRedisDel = redisInstance.del as jest.Mock;
  const mockOptimizationResultFindUnique = prisma.optimizationResult
    .findUnique as jest.Mock;
  const mockOptimizationResultCreate = prisma.optimizationResult
    .create as jest.Mock;
  const mockOptimizationResultUpdate = prisma.optimizationResult
    .update as jest.Mock;
  const mockOptimizationResultDelete = prisma.optimizationResult
    .delete as jest.Mock;
  const mockOptimizationIterationFindFirst = prisma.optimizationIteration
    .findFirst as jest.Mock;
  const mockOptimizationIterationDeleteMany = prisma.optimizationIteration
    .deleteMany as jest.Mock;
  const mockOptimizationPlacementIssueFindMany = prisma.optimizationPlacementIssue
    .findMany as jest.Mock;
  const mockOptimizationViolationFindMany = prisma.optimizationViolation
    .findMany as jest.Mock;
  const mockScheduleEntryFindMany = prisma.scheduleEntry.findMany as jest.Mock;
  const mockCourseCount = prisma.course.count as jest.Mock;
  const mockCourseFindMany = prisma.course.findMany as jest.Mock;
  const mockLecturerCount = prisma.lecturer.count as jest.Mock;
  const mockRoomCount = prisma.room.count as jest.Mock;
  const mockRoomFindMany = prisma.room.findMany as jest.Mock;
  const mockCourseLecturerCount = prisma.courseLecturer.count as jest.Mock;
  const mockCourseRoomCount = prisma.courseRoom.count as jest.Mock;
  const mockSettingsService = {
    getGeneralSettings: jest.fn(),
  };
  const mockActivityLogService = {
    logActivity: jest.fn(),
  };

  let service: OptimizationService;
  let mockQueue: {
    add: jest.Mock;
    getJob: jest.Mock;
  };

  beforeEach(() => {
    mockQueue = {
      add: jest.fn(),
      getJob: jest.fn(),
    };
    service = new OptimizationService(
      mockQueue as any,
      mockSettingsService as any,
      mockActivityLogService as any,
    );
    jest.clearAllMocks();
    mockQueue.add.mockResolvedValue({
      id: 'job-1',
      getState: jest.fn().mockResolvedValue('waiting'),
    });
    mockCourseCount.mockResolvedValue(10);
    mockCourseFindMany.mockResolvedValue([]);
    mockLecturerCount.mockResolvedValue(12);
    mockRoomCount.mockResolvedValue(8);
    mockRoomFindMany.mockResolvedValue([]);
    mockCourseLecturerCount.mockResolvedValue(14);
    mockCourseRoomCount.mockResolvedValue(9);
    mockSettingsService.getGeneralSettings.mockResolvedValue({
      activeVersionId: 'version-1',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: {},
    });
    mockOptimizationIterationDeleteMany.mockResolvedValue({ count: 0 });
    mockOptimizationResultDelete.mockResolvedValue({ id: 'opt-1' });
    mockOptimizationPlacementIssueFindMany.mockResolvedValue([]);
    mockOptimizationViolationFindMany.mockResolvedValue([]);
    mockScheduleEntryFindMany.mockResolvedValue([]);
    mockRedisDel.mockResolvedValue(1);
  });

  it('runOptimization rejects when optimization master data is empty', async () => {
    mockCourseCount.mockResolvedValue(0);
    mockLecturerCount.mockResolvedValue(0);
    mockRoomCount.mockResolvedValue(0);
    mockCourseLecturerCount.mockResolvedValue(0);
    mockCourseRoomCount.mockResolvedValue(0);

    await expect(
      service.runOptimization('user-1', {
        name: 'Optimization 1',
        algorithmType: 'HYBRID' as any,
        parameters: { maxIterations: 20000 },
      }),
    ).rejects.toThrow(
      'Master data unavailable for optimization: courses=0, lecturers=0, rooms=0, courseLecturers=0, courseRooms=0',
    );

    expect(mockOptimizationResultCreate).not.toHaveBeenCalled();
    expect(mockQueue.add).not.toHaveBeenCalled();
  });

  it('runOptimization resolves FAST preset parameters including logInterval', async () => {
    mockOptimizationResultCreate.mockResolvedValue({ id: 'opt-fast', name: 'Optimization Fast' });
    mockQueue.add.mockResolvedValue({
      id: 'opt-fast',
      getState: jest.fn().mockResolvedValue('waiting'),
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Fast',
      algorithmType: 'HYBRID' as any,
      preset: OptimizationPreset.FAST,
    });

    expect(mockOptimizationResultCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 20_000,
            reheatingThreshold: 500,
            reheatingFactor: 150,
            maxReheats: 10,
            logInterval: 500,
            tabuSearchEnabled: false,
            tabuTenure: 50,
            maxTabuListSize: 1000,
            aspirationEnabled: true,
            enableIntensification: false,
          }),
        }),
      }),
    );
    expect(mockQueue.add).toHaveBeenCalledWith(
      'run-optimization',
      expect.objectContaining({
        parameters: expect.objectContaining({ logInterval: 500 }),
      }),
      expect.any(Object),
    );
  });

  it('runOptimization applies global advanced overrides only to preset-based runs', async () => {
    mockOptimizationResultCreate.mockResolvedValue({ id: 'opt-override', name: 'Optimization Override' });
    mockQueue.add.mockResolvedValue({
      id: 'opt-override',
      getState: jest.fn().mockResolvedValue('waiting'),
    });
    mockSettingsService.getGeneralSettings.mockResolvedValue({
      activeVersionId: 'version-1',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: {
        maxIterations: 99_999,
        tabuSearchEnabled: true,
        logInterval: 7_500,
      },
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Override',
      algorithmType: 'HYBRID' as any,
      preset: OptimizationPreset.FAST,
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Legacy Override',
      algorithmType: 'HYBRID' as any,
      parameters: { maxIterations: 25_000, logInterval: 1_500 },
    });

    expect(mockOptimizationResultCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 99_999,
            tabuSearchEnabled: true,
            logInterval: 7_500,
          }),
        }),
      }),
    );
    expect(mockOptimizationResultCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 25_000,
            logInterval: 1_500,
          }),
        }),
      }),
    );
  });

  it('runOptimization resolves MEDIUM and SLOW preset parameters from the backend matrix', async () => {
    mockOptimizationResultCreate.mockResolvedValue({ id: 'opt-medium', name: 'Optimization Medium' });
    mockQueue.add.mockResolvedValue({
      id: 'opt-medium',
      getState: jest.fn().mockResolvedValue('waiting'),
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Medium',
      algorithmType: 'HYBRID' as any,
      preset: OptimizationPreset.MEDIUM,
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Slow',
      algorithmType: 'HYBRID' as any,
      preset: OptimizationPreset.SLOW,
    });

    expect(mockOptimizationResultCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 60_000,
            reheatingThreshold: 50_000_000,
            reheatingFactor: 2,
            maxReheats: 20,
            logInterval: 1_000,
            tabuSearchEnabled: true,
            tabuTenure: 5_000,
            maxTabuListSize: 10_000,
            aspirationEnabled: true,
          }),
        }),
      }),
    );
    expect(mockOptimizationResultCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 100_000,
            reheatingThreshold: 500,
            reheatingFactor: 2,
            maxReheats: 20,
            logInterval: 2_000,
            tabuSearchEnabled: true,
            tabuTenure: 5_000,
            maxTabuListSize: 10_000,
            aspirationEnabled: true,
          }),
        }),
      }),
    );
  });

  it('runOptimization falls back to the global default preset when payload is empty', async () => {
    mockOptimizationResultCreate.mockResolvedValue({ id: 'opt-default', name: 'Optimization Default' });
    mockQueue.add.mockResolvedValue({
      id: 'opt-default',
      getState: jest.fn().mockResolvedValue('waiting'),
    });
    mockSettingsService.getGeneralSettings.mockResolvedValue({
      activeVersionId: 'version-1',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      defaultOptimizationPreset: OptimizationPreset.SLOW,
      askOptimizationPresetBeforeStart: false,
      optimizationAdvancedOverrides: {},
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Default',
      algorithmType: 'HYBRID' as any,
    });

    expect(mockOptimizationResultCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 100_000,
            reheatingThreshold: 500,
            reheatingFactor: 2,
            maxReheats: 20,
            logInterval: 2_000,
            tabuSearchEnabled: true,
            tabuTenure: 5_000,
            maxTabuListSize: 10_000,
            aspirationEnabled: true,
          }),
        }),
      }),
    );
  });

  it('runOptimization keeps the legacy parameters flow working', async () => {
    mockOptimizationResultCreate.mockResolvedValue({ id: 'opt-legacy', name: 'Optimization Legacy' });
    mockQueue.add.mockResolvedValue({
      id: 'opt-legacy',
      getState: jest.fn().mockResolvedValue('waiting'),
    });

    await service.runOptimization('user-1', {
      name: 'Optimization Legacy',
      algorithmType: 'HYBRID' as any,
      parameters: { maxIterations: 25_000, logInterval: 1_500 },
    });

    expect(mockOptimizationResultCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          parameters: expect.objectContaining({
            maxIterations: 25_000,
            logInterval: 1_500,
          }),
        }),
      }),
    );
  });

  it('should use pdfTitle from settings when exporting timetable pdf', async () => {
    const mockPage = {
      setContent: jest.fn(),
      pdf: jest.fn().mockResolvedValue(Buffer.from('pdf')),
    };
    const mockBrowser = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      close: jest.fn(),
    };

    (chromium.launch as jest.Mock).mockResolvedValue(mockBrowser);

    jest.spyOn(service, 'findOne').mockResolvedValue({
      id: 'opt-1',
      name: 'Optimization 1',
      status: OptimizationStatus.COMPLETED,
      scheduleEntries: [
        {
          day: 'MONDAY',
          startSlot: 1,
          duration: 2,
          startTime: '07:30',
          endTime: '09:10',
          lecturer: { id: 'lect-1', code: 'DSN01', name: 'Dosen 1' },
          room: { code: 'R101' },
          course: {
            kelas: 'IF-1A',
            code: 'IF101',
            name: 'Algoritma',
            lecturers: [],
          },
        },
      ],
    } as any);

    const result = await service.exportTimetablePdf('opt-1');

    expect(mockSettingsService.getGeneralSettings).toHaveBeenCalled();
    expect(renderTimetablePdfHtml).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      }),
    );
    expect(result.buffer).toEqual(Buffer.from('pdf'));
    expect(result.filename).toMatch(/^timetable-opt-1-\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('cancelOptimization sets Redis flag and cancellation metadata', async () => {
    const activeOptimization = {
      id: 'opt-1',
      name: 'Optimization 1',
      status: OptimizationStatus.RUNNING,
      userId: 'owner-1',
      algorithmType: 'SIMULATED_ANNEALING',
    };
    const updatedOptimization = {
      ...activeOptimization,
      status: OptimizationStatus.CANCELLED,
      canceledAt: new Date(),
      canceledBy: 'actor-1',
    };

    mockOptimizationResultFindUnique.mockResolvedValue(activeOptimization);
    mockOptimizationResultUpdate.mockResolvedValue(updatedOptimization);
    mockQueue.getJob.mockResolvedValue({
      remove: jest.fn().mockRejectedValue(new Error('locked')),
    });

    const result = await service.cancelOptimization('opt-1', {
      userId: 'actor-1',
      actorName: 'Admin',
    });

    expect(mockRedisSet).toHaveBeenCalledWith(
      'optimization:cancel:opt-1',
      '1',
      'EX',
      3600,
    );
    expect(mockOptimizationResultUpdate).toHaveBeenCalledWith({
      where: { id: 'opt-1' },
      data: {
        status: OptimizationStatus.CANCELLED,
        canceledAt: expect.any(Date),
        canceledBy: 'actor-1',
      },
    });
    expect(result.optimization).toBe(updatedOptimization);
  });

  it('getProgress keeps CANCELLED from DB even when BullMQ job is active', async () => {
    mockOptimizationResultFindUnique.mockResolvedValue({
      id: 'opt-1',
      name: 'Optimization 1',
      status: OptimizationStatus.CANCELLED,
      parameters: { maxIterations: 20000 },
      createdAt: new Date('2026-04-26T00:00:00.000Z'),
      executionTime: null,
      initialCost: null,
      hardViolations: 0,
      softViolations: 0,
    });
    mockQueue.getJob.mockResolvedValue({
      getState: jest.fn().mockResolvedValue('active'),
    });
    mockRedisGet.mockResolvedValue(null);
    mockOptimizationIterationFindFirst.mockResolvedValue(null);

    const progress = await service.getProgress('opt-1');

    expect(progress.status).toBe(OptimizationStatus.CANCELLED);
  });

  it('remove waits for an active job to stop before deleting queue state and DB data', async () => {
    const existingOptimization = {
      id: 'opt-1',
      name: 'Optimization 1',
      status: OptimizationStatus.CANCELLED,
      userId: 'owner-1',
      algorithmType: 'SIMULATED_ANNEALING',
    };
    const activeJob = {
      getState: jest.fn().mockResolvedValue('active'),
    };
    const completedJob = {
      getState: jest.fn().mockResolvedValue('completed'),
      remove: jest.fn().mockResolvedValue(undefined),
    };

    mockOptimizationResultFindUnique.mockResolvedValue(existingOptimization);
    mockQueue.getJob
      .mockResolvedValueOnce(activeJob)
      .mockResolvedValueOnce(completedJob)
      .mockResolvedValueOnce(completedJob);
    jest
      .spyOn(service as any, 'sleep')
      .mockImplementation(() => Promise.resolve());

    await service.remove('opt-1', {
      userId: 'actor-1',
      actorName: 'Admin',
    });

    expect(mockRedisSet).toHaveBeenCalledWith(
      'optimization:cancel:opt-1',
      '1',
      'EX',
      3600,
    );
    expect(completedJob.remove).toHaveBeenCalled();
    expect(mockOptimizationIterationDeleteMany).toHaveBeenCalledWith({
      where: { optimizationId: 'opt-1' },
    });
    expect(mockOptimizationResultDelete).toHaveBeenCalledWith({
      where: { id: 'opt-1' },
    });
    expect(mockRedisDel).toHaveBeenCalledWith('optimization:cancel:opt-1');
    expect(mockRedisDel).toHaveBeenCalledWith('optimization:progress:opt-1');
  });

  it('remove marks a running optimization as cancelled before waiting for worker shutdown', async () => {
    const existingOptimization = {
      id: 'opt-1',
      name: 'Optimization 1',
      status: OptimizationStatus.RUNNING,
      userId: 'owner-1',
      algorithmType: 'SIMULATED_ANNEALING',
    };
    const activeJob = {
      getState: jest.fn().mockResolvedValue('active'),
    };
    const waitingJob = {
      getState: jest.fn().mockResolvedValue('waiting'),
      remove: jest.fn().mockResolvedValue(undefined),
    };

    mockOptimizationResultFindUnique.mockResolvedValue(existingOptimization);
    mockQueue.getJob
      .mockResolvedValueOnce(activeJob)
      .mockResolvedValueOnce(waitingJob)
      .mockResolvedValueOnce(waitingJob);
    jest
      .spyOn(service as any, 'sleep')
      .mockImplementation(() => Promise.resolve());

    await service.remove('opt-1', {
      userId: 'actor-1',
      actorName: 'Admin',
    });

    expect(mockOptimizationResultUpdate).toHaveBeenCalledWith({
      where: { id: 'opt-1' },
      data: {
        status: OptimizationStatus.CANCELLED,
        canceledAt: expect.any(Date),
        canceledBy: 'actor-1',
      },
    });
  });

  it('getPlacementIssues returns stored placement issues', async () => {
    const storedIssue = {
      id: 'issue-1',
      optimizationId: 'opt-1',
      type: 'UNSCHEDULED',
      severity: 'BLOCKER',
      courseCode: 'IF101',
      courseName: 'Algoritma',
      className: 'IF-1A',
      lecturerCodes: [],
      reason: 'Tidak terjadwal',
      createdAt: new Date('2026-07-08T00:00:00.000Z'),
    };
    mockOptimizationResultFindUnique.mockResolvedValue({ id: 'opt-1' });
    mockOptimizationPlacementIssueFindMany.mockResolvedValue([storedIssue]);

    await expect(service.getPlacementIssues('opt-1')).resolves.toEqual([
      expect.objectContaining({
        ...storedIssue,
        repair: expect.objectContaining({
          mode: 'view-only',
          draggable: false,
        }),
      }),
    ]);
  });

  it('getPlacementIssues builds fallback hard violation rows for older runs', async () => {
    mockOptimizationResultFindUnique.mockResolvedValue({ id: 'opt-1' });
    mockOptimizationPlacementIssueFindMany.mockResolvedValue([]);
    mockOptimizationViolationFindMany.mockResolvedValue([
      {
        constraintType: 'hard',
        constraintName: 'No Lecturer Conflict',
        description: 'IF101 IF-1A conflicts with IF102 IF-1B',
      },
    ]);
    mockScheduleEntryFindMany.mockResolvedValue([
      {
        id: 'schedule-1',
        optimizationId: 'opt-1',
        courseCode: 'IF101',
        lecturerCode: 'DSN01',
        roomCode: 'R101',
        day: 'MONDAY',
        startTime: '07:30',
        endTime: '10:00',
        course: {
          code: 'IF101',
          name: 'Algoritma',
          kelas: 'IF-1A',
          classType: 'PAGI',
          courseClasses: [
            { className: 'IF-1A', prodi: { name: 'Informatika' } },
          ],
        },
      },
      {
        id: 'schedule-2',
        optimizationId: 'opt-1',
        courseCode: 'IF102',
        lecturerCode: 'DSN01',
        roomCode: 'R102',
        day: 'MONDAY',
        startTime: '07:30',
        endTime: '10:00',
        course: {
          code: 'IF102',
          name: 'Struktur Data',
          kelas: 'IF-1B',
          classType: 'PAGI',
          courseClasses: [
            { className: 'IF-1B', prodi: { name: 'Informatika' } },
          ],
        },
      },
    ]);

    const issues = await service.getPlacementIssues('opt-1');

    expect(issues).toHaveLength(2);
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'hard-opt-1-schedule-1',
          type: 'HARD_VIOLATION',
          severity: 'BLOCKER',
          courseCode: 'IF101',
          className: 'IF-1A',
          prodi: 'Informatika',
        }),
        expect.objectContaining({
          id: 'hard-opt-1-schedule-2',
          type: 'HARD_VIOLATION',
          severity: 'BLOCKER',
          courseCode: 'IF102',
          className: 'IF-1B',
        }),
      ]),
    );
  });

  it('getPlacementIssues falls back when placement issue table is missing', async () => {
    mockOptimizationResultFindUnique.mockResolvedValue({ id: 'opt-1' });
    mockOptimizationPlacementIssueFindMany.mockRejectedValue({ code: 'P2021' });
    mockOptimizationViolationFindMany.mockResolvedValue([
      {
        constraintType: 'hard',
        constraintName: 'No Room Conflict',
        description: 'IF101 IF-1A overlaps in R101',
      },
    ]);
    mockScheduleEntryFindMany.mockResolvedValue([
      {
        id: 'schedule-1',
        optimizationId: 'opt-1',
        courseCode: 'IF101',
        lecturerCode: 'DSN01',
        roomCode: 'R101',
        day: 'MONDAY',
        startTime: '07:30',
        endTime: '10:00',
        course: {
          code: 'IF101',
          name: 'Algoritma',
          kelas: 'IF-1A',
          classType: 'PAGI',
          courseClasses: [
            { className: 'IF-1A', prodi: { name: 'Informatika' } },
          ],
        },
      },
    ]);

    await expect(service.getPlacementIssues('opt-1')).resolves.toEqual([
      expect.objectContaining({
        type: 'HARD_VIOLATION',
        courseCode: 'IF101',
        className: 'IF-1A',
      }),
    ]);
  });

  it('getPlacementIssues does not add fallback hard rows when stored hard issues exist', async () => {
    const hardIssue = {
      id: 'issue-hard',
      optimizationId: 'opt-1',
      type: 'HARD_VIOLATION',
      severity: 'BLOCKER',
      courseCode: 'IF101',
      courseName: 'Algoritma',
      className: 'IF-1A',
      lecturerCodes: ['DSN01'],
      reason: 'Stored hard violation',
      createdAt: new Date('2026-07-08T00:00:00.000Z'),
    };
    mockOptimizationResultFindUnique.mockResolvedValue({ id: 'opt-1' });
    mockOptimizationPlacementIssueFindMany.mockResolvedValue([hardIssue]);

    await expect(service.getPlacementIssues('opt-1')).resolves.toEqual([
      expect.objectContaining({
        ...hardIssue,
        repair: expect.objectContaining({
          mode: 'view-only',
          draggable: false,
        }),
      }),
    ]);
    expect(mockOptimizationViolationFindMany).not.toHaveBeenCalled();
  });
});
