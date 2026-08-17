import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ActivityType,
  DayOfWeek,
  OptimizationStatus,
  SemesterType,
} from '@sijaku/database';
import { ActivityLogService } from '../common/activity-log.service';
import { SettingsService } from '../settings/settings.service';
import { IntegrationService } from './integration.service';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    appSetting: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    scheduleEntry: {
      findMany: jest.fn(),
    },
    optimizationResult: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
  },
}));

import { prisma } from '@sijaku/database';

describe('IntegrationService', () => {
  let service: IntegrationService;
  const settingsService = {
    getActiveVersionId: jest.fn(),
  };
  const activityLogService = {
    logActivity: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationService,
        {
          provide: SettingsService,
          useValue: settingsService,
        },
        {
          provide: ActivityLogService,
          useValue: activityLogService,
        },
      ],
    }).compile();

    service = module.get<IntegrationService>(IntegrationService);
    jest.clearAllMocks();
  });

  it('regenerates an API key and stores only hashed metadata', async () => {
    settingsService.getActiveVersionId.mockResolvedValue('version-1');
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      integrationApiKeyHash: null,
      integrationApiKeyPrefix: null,
      integrationApiKeyLastFour: null,
      integrationApiKeyCreatedAt: null,
      integrationApiKeyLastUsedAt: null,
    });
    (prisma.appSetting.update as jest.Mock).mockResolvedValue(undefined);

    const result = await service.regenerateIntegrationApiKey({
      userId: 'user-1',
      actorName: 'Admin',
    });

    expect(result.apiKey).toMatch(/^sk_sijaku_/);
    expect(prisma.appSetting.update).toHaveBeenCalledWith({
      where: { id: 'general' },
      data: expect.objectContaining({
        integrationApiKeyHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        integrationApiKeyPrefix: expect.any(String),
        integrationApiKeyLastFour: expect.any(String),
        integrationApiKeyCreatedAt: expect.any(Date),
        integrationApiKeyLastUsedAt: null,
      }),
    });
    expect(activityLogService.logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.SETTINGS_UPDATED,
      'Integration API key generated',
      expect.objectContaining({
        action: 'generate-integration-api-key',
      }),
    );
  });

  it('updates lastUsedAt for valid integration API keys', async () => {
    settingsService.getActiveVersionId.mockResolvedValue('version-1');
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      integrationApiKeyHash:
        '0bca0e33968631fe8431676456747140512f9b1d5915550cb8caed874284c6ea',
      integrationApiKeyPrefix: 'sk_sijaku_valid1',
      integrationApiKeyLastFour: '1234',
      integrationApiKeyCreatedAt: new Date('2026-06-06T08:00:00.000Z'),
      integrationApiKeyLastUsedAt: null,
    });
    (prisma.appSetting.update as jest.Mock).mockResolvedValue(undefined);

    await expect(
      service.validateIntegrationApiKey('sk_sijaku_test_valid_key'),
    ).resolves.toBeUndefined();

    expect(prisma.appSetting.update).toHaveBeenCalledWith({
      where: { id: 'general' },
      data: { integrationApiKeyLastUsedAt: expect.any(Date) },
    });
  });

  it('rejects invalid integration API keys', async () => {
    settingsService.getActiveVersionId.mockResolvedValue('version-1');
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      integrationApiKeyHash:
        '4d449b74af2ac5c80a4f054e5a7a0f6b77d0c8f3f0f4d321f59cb66f6c180e4a',
      integrationApiKeyPrefix: 'sk_sijaku_abcd12',
      integrationApiKeyLastFour: 'WXYZ',
      integrationApiKeyCreatedAt: new Date(),
      integrationApiKeyLastUsedAt: null,
    });

    await expect(
      service.validateIntegrationApiKey('sk_sijaku_invalid'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns schedule rows for a specific optimization', async () => {
    (prisma.optimizationResult.findUnique as jest.Mock).mockResolvedValue(
      createOptimization({ id: 'opt-1', status: OptimizationStatus.RUNNING }),
    );
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([
      createScheduleEntry(),
    ]);

    await expect(service.getSchedules('opt-1')).resolves.toEqual([
      expect.objectContaining({
        versionId: 'version-1',
        courseId: 'course-1',
        lecturerId: 'lecturer-1',
        roomId: 'room-1',
        semesterType: SemesterType.GENAP,
        optimizationId: 'opt-1',
        day: 'MONDAY',
        dayLabel: 'Senin',
        startSlot: 1,
        duration: 3,
        isOptimized: true,
        isManualEdit: false,
        roomName: 'Ruang 301',
        roomCapacity: 40,
        roomLocation: 'A',
        roomType: 'THEORY',
        timeRange: '07:30-10:00',
        startTime: '07:30',
        endTime: '10:00',
        courseName: 'Algoritma',
        classLabel: 'IF-1A',
        lecturerName: 'Nugroho Triarso',
        participantCount: 35,
        courseCode: 'IF13AL13',
        programStudiId: 'prodi-1',
        programStudiName: 'Informatika',
        roomCode: 'R301',
        lecturerCode: 'NGT',
        programStudiCode: 'IF',
        sourceCourseCode: 'GS13RG02',
        sourceRoomCode: 'G4-R3',
        sourceLecturerCode: 'NGT',
      }),
    ]);
    expect(prisma.scheduleEntry.findMany).toHaveBeenCalledWith({
      where: {
        versionId: 'version-1',
        optimizationId: 'opt-1',
      },
      include: expect.any(Object),
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  });

  it('filters schedule rows by day', async () => {
    (prisma.optimizationResult.findUnique as jest.Mock).mockResolvedValue(
      createOptimization({ id: 'opt-1', status: OptimizationStatus.RUNNING }),
    );
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([
      createScheduleEntry(),
    ]);

    await service.getSchedules('opt-1', DayOfWeek.MONDAY);

    expect(prisma.scheduleEntry.findMany).toHaveBeenCalledWith({
      where: {
        versionId: 'version-1',
        optimizationId: 'opt-1',
        day: DayOfWeek.MONDAY,
      },
      include: expect.any(Object),
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });
  });

  it('returns an empty list when the selected day has no schedule rows', async () => {
    (prisma.optimizationResult.findUnique as jest.Mock).mockResolvedValue(
      createOptimization({ id: 'opt-1', status: OptimizationStatus.COMPLETED }),
    );
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([]);

    await expect(
      service.getSchedules('opt-1', DayOfWeek.SUNDAY),
    ).resolves.toEqual([]);
  });

  it('falls back to the latest completed optimization when optimizationId is omitted', async () => {
    (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
      createOptimization({ id: 'opt-latest', status: OptimizationStatus.COMPLETED }),
    );
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([
      createScheduleEntry({ optimizationId: 'opt-latest' }),
    ]);

    const result = await service.getSchedules();

    expect(prisma.optimizationResult.findFirst).toHaveBeenCalledWith({
      where: { status: OptimizationStatus.COMPLETED },
      include: { version: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    expect(result).toHaveLength(1);
    expect(result[0]?.optimizationId).toBe('opt-latest');
  });

  it('throws when the latest completed optimization has no schedule rows', async () => {
    (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(
      createOptimization({ id: 'opt-empty', status: OptimizationStatus.COMPLETED }),
    );
    (prisma.scheduleEntry.findMany as jest.Mock).mockResolvedValue([]);

    await expect(service.getSchedules()).rejects.toThrow(
      new NotFoundException('Latest completed optimization does not have schedule entries'),
    );
  });

  it('throws when the requested optimization does not exist', async () => {
    (prisma.optimizationResult.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(service.getSchedules('missing')).rejects.toThrow(
      new NotFoundException('Optimization result with ID missing not found'),
    );
  });

  it('throws when no completed optimization exists', async () => {
    (prisma.optimizationResult.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(service.getSchedules()).rejects.toThrow(
      new NotFoundException('No completed optimization result found'),
    );
  });
});

function createOptimization({
  id,
  status,
}: {
  id: string;
  status: OptimizationStatus;
}) {
  return {
    id,
    name: `Optimization ${id}`,
    status,
    version: {
      id: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
    },
  };
}

function createScheduleEntry(overrides?: Partial<Record<string, unknown>>) {
  return {
    optimizationId: 'opt-1',
    day: 'MONDAY',
    startSlot: 1,
    duration: 3,
    startTime: '07:30',
    endTime: '10:00',
    roomCode: 'G4-R3',
    lecturerCode: 'NGT',
    courseCode: 'GS13RG02',
    isOptimized: true,
    isManualEdit: false,
    room: {
      id: 'room-1',
      code: 'R301',
      name: 'Ruang 301',
      capacity: 40,
      location: 'A',
      type: 'THEORY',
    },
    lecturer: {
      id: 'lecturer-1',
      code: 'NGT',
      name: 'Nugroho Triarso',
    },
    course: {
      id: 'course-1',
      code: 'IF13AL13',
      name: 'Algoritma',
      kelas: 'IF-1A',
      peserta: 35,
      courseClasses: [
        {
          id: 'course-class-1',
          courseId: 'course-1',
          prodiId: 'prodi-1',
          className: 'IF-1A',
          sortOrder: 1,
          prodi: {
            id: 'prodi-1',
            code: 'IF',
            name: 'Informatika',
          },
        },
      ],
    },
    ...overrides,
  };
}
