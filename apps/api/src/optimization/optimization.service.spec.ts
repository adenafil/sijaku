import {
  AlgorithmType,
  OptimizationStatus,
  SemesterType,
} from '@sijaku/database';
import { prisma } from '@sijaku/database';
import Redis from 'ioredis';
import { OptimizationService } from './optimization.service';
import { renderTimetablePdfHtml } from './pdf/timetable-pdf.renderer';
import {
  paginateTimetableSummaryClasses,
  renderTimetableSummaryMeasurementHtml,
  renderTimetableSummaryPdfHtml,
} from './pdf/timetable-summary-pdf.renderer';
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
    },
    lecturer: {
      count: jest.fn(),
    },
    room: {
      count: jest.fn(),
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
    timetableShare: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(async (callback) =>
      callback((jest.requireMock('@sijaku/database') as any).prisma),
    ),
  },
}));

jest.mock('./pdf/timetable-pdf.renderer', () => ({
  renderTimetablePdfHtml: jest.fn(() => '<html><body>pdf</body></html>'),
}));

jest.mock('./pdf/timetable-summary-pdf.renderer', () => ({
  paginateTimetableSummaryClasses: jest.fn((classes) => [classes]),
  renderTimetableSummaryMeasurementHtml: jest.fn(
    () => '<html><body>measure-summary</body></html>',
  ),
  renderTimetableSummaryPdfHtml: jest.fn(
    () => '<html><body>summary</body></html>',
  ),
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
  const mockCourseCount = prisma.course.count as jest.Mock;
  const mockLecturerCount = prisma.lecturer.count as jest.Mock;
  const mockRoomCount = prisma.room.count as jest.Mock;
  const mockCourseLecturerCount = prisma.courseLecturer.count as jest.Mock;
  const mockCourseRoomCount = prisma.courseRoom.count as jest.Mock;
  const mockTimetableShareFindUnique = prisma.timetableShare
    .findUnique as jest.Mock;
  const mockTimetableShareFindFirst = prisma.timetableShare
    .findFirst as jest.Mock;
  const mockTimetableShareFindMany = prisma.timetableShare
    .findMany as jest.Mock;
  const mockTimetableShareCreate = prisma.timetableShare.create as jest.Mock;
  const mockTimetableShareDeleteMany = prisma.timetableShare
    .deleteMany as jest.Mock;
  const mockTimetableShareUpdateMany = prisma.timetableShare
    .updateMany as jest.Mock;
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
    mockLecturerCount.mockResolvedValue(12);
    mockRoomCount.mockResolvedValue(8);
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
    mockRedisDel.mockResolvedValue(1);
    mockTimetableShareUpdateMany.mockResolvedValue({ count: 1 });
    mockTimetableShareDeleteMany.mockResolvedValue({ count: 1 });
    mockTimetableShareFindFirst.mockResolvedValue(null);
    mockTimetableShareFindMany.mockResolvedValue([]);
    process.env.TIMETABLE_SHARE_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString(
      'base64',
    );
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
    mockOptimizationResultCreate.mockResolvedValue({
      id: 'opt-fast',
      name: 'Optimization Fast',
    });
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
            tabuSearchEnabled: true,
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

  it('canonicalizes the algorithm type from the effective Tabu configuration', async () => {
    mockOptimizationResultCreate
      .mockResolvedValueOnce({ id: 'opt-sa', name: 'Optimization SA' })
      .mockResolvedValueOnce({ id: 'opt-hybrid', name: 'Optimization Hybrid' });

    await service.runOptimization('user-1', {
      name: 'Optimization SA',
      parameters: { tabuSearchEnabled: false },
    });
    await service.runOptimization('user-1', {
      name: 'Optimization Hybrid',
      algorithmType: AlgorithmType.SA,
      parameters: { tabuSearchEnabled: true },
    });

    expect(mockOptimizationResultCreate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({ algorithmType: AlgorithmType.SA }),
      }),
    );
    expect(mockQueue.add).toHaveBeenNthCalledWith(
      1,
      'run-optimization',
      expect.objectContaining({ algorithmType: AlgorithmType.SA }),
      expect.any(Object),
    );
    expect(mockOptimizationResultCreate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({ algorithmType: AlgorithmType.HYBRID }),
      }),
    );
    expect(mockQueue.add).toHaveBeenNthCalledWith(
      2,
      'run-optimization',
      expect.objectContaining({ algorithmType: AlgorithmType.HYBRID }),
      expect.any(Object),
    );
    expect(mockActivityLogService.logActivity).toHaveBeenNthCalledWith(
      1,
      'user-1',
      'OPTIMIZATION_STARTED',
      'Optimization started: Optimization SA (SA Only)',
      expect.any(Object),
    );
    expect(mockActivityLogService.logActivity).toHaveBeenNthCalledWith(
      2,
      'user-1',
      'OPTIMIZATION_STARTED',
      'Optimization started: Optimization Hybrid (Hybrid (SA + TS))',
      expect.any(Object),
    );
  });

  it('runOptimization applies global advanced overrides only to preset-based runs', async () => {
    mockOptimizationResultCreate.mockResolvedValue({
      id: 'opt-override',
      name: 'Optimization Override',
    });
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
    mockOptimizationResultCreate.mockResolvedValue({
      id: 'opt-medium',
      name: 'Optimization Medium',
    });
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
    mockOptimizationResultCreate.mockResolvedValue({
      id: 'opt-default',
      name: 'Optimization Default',
    });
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
    mockOptimizationResultCreate.mockResolvedValue({
      id: 'opt-legacy',
      name: 'Optimization Legacy',
    });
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

  it('renders class summaries on A3 without using the per-class renderer', async () => {
    const mockPage = {
      setContent: jest.fn(),
      evaluate: jest.fn().mockResolvedValue({
        printableHeight: 1084,
        headingHeight: 80,
        tableHeaderHeight: 76,
        footerHeight: 14,
        rowHeights: [83],
      }),
      pdf: jest.fn().mockResolvedValue(Buffer.from('summary-pdf')),
    };
    const mockBrowser = {
      newPage: jest.fn().mockResolvedValue(mockPage),
      close: jest.fn(),
    };
    (chromium.launch as jest.Mock).mockResolvedValue(mockBrowser);

    jest.spyOn(service, 'findOne').mockResolvedValue({
      id: 'opt-summary',
      name: 'Summary optimization',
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
            kelas: 'MG-1A',
            code: 'MK101',
            name: 'Pengantar Bisnis',
            lecturers: [],
          },
        },
      ],
    } as any);

    const result = await service.exportTimetablePdf('opt-summary', {
      basis: 'summary',
      variant: 'color',
    });

    expect(renderTimetableSummaryMeasurementHtml).toHaveBeenCalled();
    expect(paginateTimetableSummaryClasses).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({
        printableHeight: 1084,
        rowHeights: [83],
      }),
    );
    expect(renderTimetableSummaryPdfHtml).toHaveBeenCalledWith(
      expect.objectContaining({ classes: expect.any(Array) }),
      expect.any(Array),
    );
    expect(mockPage.setContent).toHaveBeenCalledTimes(2);
    expect(mockPage.pdf).toHaveBeenCalledWith({
      format: 'A3',
      landscape: true,
      printBackground: true,
    });
    expect(result).toEqual({
      buffer: Buffer.from('summary-pdf'),
      filename: expect.stringMatching(/-summary\.pdf$/),
    });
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

  it('creates a public snapshot without persisting the plaintext token', async () => {
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.from('pdf'),
      filename: 'private.pdf',
    });
    mockTimetableShareCreate.mockImplementation(async ({ data }: any) => ({
      id: 'share-1',
      basis: data.basis,
      variant: data.variant,
      filename: data.filename,
      createdAt: new Date(),
      snapshotUpdatedAt: data.snapshotUpdatedAt,
      revokedAt: null,
      accessCount: 0,
      lastAccessedAt: null,
    }));

    const result = await service.createTimetableShare('opt-1', 'user-1', {
      basis: 'class',
      variant: 'color',
    });

    expect(service.exportTimetablePdf).toHaveBeenCalledWith('opt-1', {
      basis: 'class',
      variant: 'color',
      publicMode: true,
      showLecturerCodes: true,
    });

    const createData = mockTimetableShareCreate.mock.calls[0][0].data;
    expect(createData.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(createData).not.toHaveProperty('token');
    expect(createData.filename).toMatch(
      /^timetable-classes-\d{4}-\d{2}-\d{2}\.pdf$/,
    );
    expect(result.path).toMatch(/^\/public\/timetable\/[A-Za-z0-9_-]{43}$/);
    const plaintextToken = result.path.split('/').at(-1)!;
    expect(JSON.stringify(createData)).not.toContain(plaintextToken);
    expect(createData.encryptedToken).not.toContain(plaintextToken);
  });

  it('shows lecturer codes for lecturer-based public snapshots', async () => {
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.from('pdf'),
      filename: 'private.pdf',
    });
    mockTimetableShareCreate.mockImplementation(async ({ data }: any) => ({
      id: 'share-1',
      basis: data.basis,
      variant: data.variant,
      filename: data.filename,
      createdAt: new Date(),
      snapshotUpdatedAt: data.snapshotUpdatedAt,
      revokedAt: null,
      accessCount: 0,
      lastAccessedAt: null,
    }));

    await service.createTimetableShare('opt-1', 'user-1', {
      basis: 'lecturer',
      variant: 'plain',
    });

    expect(service.exportTimetablePdf).toHaveBeenCalledWith('opt-1', {
      basis: 'lecturer',
      variant: 'plain',
      publicMode: true,
      showLecturerCodes: true,
    });
  });

  it('keeps summary public snapshots on their own lecturer-code behavior', async () => {
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.from('pdf'),
      filename: 'private.pdf',
    });
    mockTimetableShareCreate.mockImplementation(async ({ data }: any) => ({
      id: 'share-1',
      basis: data.basis,
      variant: data.variant,
      filename: data.filename,
      createdAt: new Date(),
      snapshotUpdatedAt: data.snapshotUpdatedAt,
      revokedAt: null,
      accessCount: 0,
      lastAccessedAt: null,
    }));

    await service.createTimetableShare('opt-1', 'user-1', {
      basis: 'summary',
      variant: 'color',
    });

    expect(service.exportTimetablePdf).toHaveBeenCalledWith('opt-1', {
      basis: 'summary',
      variant: 'color',
      publicMode: true,
      showLecturerCodes: false,
    });
  });

  it('rejects a public snapshot larger than 20 MB before writing share data', async () => {
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.alloc(20 * 1024 * 1024 + 1),
      filename: 'private.pdf',
    });

    await expect(
      service.createTimetableShare('opt-1', 'user-1', {
        basis: 'class',
        variant: 'plain',
      }),
    ).rejects.toThrow('PDF snapshot exceeds the 20 MB limit');
    expect(mockTimetableShareCreate).not.toHaveBeenCalled();
  });

  it('returns 409 for a duplicate active combination without rendering another PDF', async () => {
    mockTimetableShareFindFirst.mockResolvedValue({ id: 'share-existing' });
    const render = jest.spyOn(service, 'exportTimetablePdf');

    await expect(
      service.createTimetableShare('opt-1', 'user-1', {
        basis: 'class',
        variant: 'color',
      }),
    ).rejects.toThrow('An active public link already exists');

    expect(render).not.toHaveBeenCalled();
    expect(mockTimetableShareCreate).not.toHaveBeenCalled();
  });

  it('lists decryptable active paths without exposing encrypted token data', async () => {
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.from('pdf'),
      filename: 'private.pdf',
    });
    mockTimetableShareCreate.mockImplementation(async ({ data }: any) => ({
      id: 'share-1',
      basis: data.basis,
      variant: data.variant,
      filename: data.filename,
      createdAt: new Date(),
      snapshotUpdatedAt: data.snapshotUpdatedAt,
      revokedAt: null,
      accessCount: 0,
      lastAccessedAt: null,
    }));
    const created = await service.createTimetableShare('opt-1', 'user-1', {
      basis: 'class',
      variant: 'color',
    });
    const createData = mockTimetableShareCreate.mock.calls[0][0].data;
    jest.spyOn(service, 'findOne').mockResolvedValue({ id: 'opt-1' } as any);
    mockTimetableShareFindMany.mockResolvedValue([
      {
        id: 'share-1',
        basis: 'class',
        variant: 'color',
        filename: createData.filename,
        encryptedToken: createData.encryptedToken,
        createdAt: new Date(),
        snapshotUpdatedAt: new Date(),
        revokedAt: null,
        accessCount: 4,
        lastAccessedAt: null,
      },
      {
        id: 'share-legacy',
        basis: 'lecturer',
        variant: 'plain',
        filename: 'legacy.pdf',
        encryptedToken: null,
        createdAt: new Date(),
        snapshotUpdatedAt: new Date(),
        revokedAt: null,
        accessCount: 1,
        lastAccessedAt: null,
      },
    ]);

    const listed = await service.listTimetableShares('opt-1');

    expect(listed[0]).toMatchObject({
      path: created.path,
      linkAvailable: true,
      accessCount: 4,
    });
    expect(listed[0]).not.toHaveProperty('encryptedToken');
    expect(listed[1]).toMatchObject({ linkAvailable: false });
    expect(listed[1]).not.toHaveProperty('path');
  });

  it('updates only the PDF snapshot fields and preserves the public identity and access stats', async () => {
    mockTimetableShareFindFirst.mockResolvedValue({
      basis: 'lecturer',
      variant: 'plain',
    });
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.from('new-pdf'),
      filename: 'ignored-private-name.pdf',
    });

    await service.updateTimetableSharePdf('opt-1', 'share-1');

    expect(service.exportTimetablePdf).toHaveBeenCalledWith('opt-1', {
      basis: 'lecturer',
      variant: 'plain',
      publicMode: true,
      showLecturerCodes: true,
    });
    const updateData = mockTimetableShareUpdateMany.mock.calls[0][0].data;
    expect(Buffer.from(updateData.pdf)).toEqual(Buffer.from('new-pdf'));
    expect(updateData).toEqual({
      pdf: expect.any(Uint8Array),
      filename: expect.stringMatching(/^timetable-lecturers-/),
      snapshotUpdatedAt: expect.any(Date),
    });
    expect(updateData).not.toHaveProperty('tokenHash');
    expect(updateData).not.toHaveProperty('encryptedToken');
    expect(updateData).not.toHaveProperty('accessCount');
  });

  it('keeps the previous PDF when an update exceeds 20 MB', async () => {
    mockTimetableShareFindFirst.mockResolvedValue({
      basis: 'class',
      variant: 'color',
    });
    jest.spyOn(service, 'exportTimetablePdf').mockResolvedValue({
      buffer: Buffer.alloc(20 * 1024 * 1024 + 1),
      filename: 'oversized.pdf',
    });

    await expect(
      service.updateTimetableSharePdf('opt-1', 'share-1'),
    ).rejects.toThrow('PDF snapshot exceeds the 20 MB limit');
    expect(mockTimetableShareUpdateMany).not.toHaveBeenCalled();
  });

  it('keeps the previous PDF when rendering an update fails', async () => {
    mockTimetableShareFindFirst.mockResolvedValue({
      basis: 'class',
      variant: 'color',
    });
    jest
      .spyOn(service, 'exportTimetablePdf')
      .mockRejectedValue(new Error('Chromium render failed'));

    await expect(
      service.updateTimetableSharePdf('opt-1', 'share-1'),
    ).rejects.toThrow('Chromium render failed');
    expect(mockTimetableShareUpdateMany).not.toHaveBeenCalled();
  });

  it('rejects updates for revoked or deleted shares before rendering', async () => {
    mockTimetableShareFindFirst.mockResolvedValue(null);
    const render = jest.spyOn(service, 'exportTimetablePdf');

    await expect(
      service.updateTimetableSharePdf('opt-1', 'share-1'),
    ).rejects.toThrow('Active timetable share not found');
    expect(render).not.toHaveBeenCalled();
  });

  it('hard deletes a share record', async () => {
    await service.deleteTimetableShare('opt-1', 'share-1');

    expect(mockTimetableShareDeleteMany).toHaveBeenCalledWith({
      where: { id: 'share-1', optimizationId: 'opt-1' },
    });
  });

  it('returns generic not found after a share is hard deleted', async () => {
    mockTimetableShareFindUnique.mockResolvedValue(null);

    await expect(service.getPublicTimetable('a'.repeat(43))).rejects.toThrow(
      'Timetable not found',
    );
    expect(mockTimetableShareUpdateMany).not.toHaveBeenCalled();
  });

  it('returns generic not found for a revoked public snapshot', async () => {
    mockTimetableShareFindUnique.mockResolvedValue({
      id: 'share-1',
      pdf: Uint8Array.from(Buffer.from('pdf')),
      filename: 'timetable-classes.pdf',
      revokedAt: new Date(),
    });

    await expect(service.getPublicTimetable('a'.repeat(43))).rejects.toThrow(
      'Timetable not found',
    );
    expect(mockTimetableShareUpdateMany).not.toHaveBeenCalled();
  });

  it('increments access metadata for a valid public snapshot', async () => {
    mockTimetableShareFindUnique.mockResolvedValue({
      id: 'share-1',
      pdf: Uint8Array.from(Buffer.from('pdf')),
      filename: 'timetable-classes.pdf',
      revokedAt: null,
    });

    const result = await service.getPublicTimetable('a'.repeat(43));

    expect(result.buffer).toEqual(Buffer.from('pdf'));
    expect(mockTimetableShareUpdateMany).toHaveBeenCalledWith({
      where: { id: 'share-1', revokedAt: null },
      data: {
        accessCount: { increment: 1 },
        lastAccessedAt: expect.any(Date),
      },
    });
  });
});
