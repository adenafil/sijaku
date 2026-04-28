import { OptimizationStatus, SemesterType } from '@sijaku/database';
import { prisma } from '@sijaku/database';
import Redis from 'ioredis';
import { OptimizationService } from './optimization.service';
import { renderTimetablePdfHtml } from './pdf/timetable-pdf.renderer';
import { chromium } from 'playwright';

jest.mock('ioredis', () =>
  jest.fn().mockImplementation(() => ({
    get: jest.fn(),
    set: jest.fn(),
  })),
);

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    optimizationResult: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    optimizationIteration: {
      findFirst: jest.fn(),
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
  const mockOptimizationResultFindUnique = prisma.optimizationResult
    .findUnique as jest.Mock;
  const mockOptimizationResultUpdate = prisma.optimizationResult
    .update as jest.Mock;
  const mockOptimizationIterationFindFirst = prisma.optimizationIteration
    .findFirst as jest.Mock;
  const mockSettingsService = {
    getGeneralSettings: jest.fn(),
  };
  const mockActivityLogService = {
    logActivity: jest.fn(),
  };

  let service: OptimizationService;
  let mockQueue: {
    getJob: jest.Mock;
  };

  beforeEach(() => {
    mockQueue = {
      getJob: jest.fn(),
    };
    service = new OptimizationService(
      mockQueue as any,
      mockSettingsService as any,
      mockActivityLogService as any,
    );
    jest.clearAllMocks();
    mockSettingsService.getGeneralSettings.mockResolvedValue({
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
    });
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
});
