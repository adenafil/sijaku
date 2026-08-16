import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ActivityType, SemesterType } from '@sijaku/database';
import { SettingsService } from './settings.service';
import { ActivityLogService } from '../common/activity-log.service';
import { OptimizationPreset } from '../optimization/helpers/optimization-preset.helper';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    appSetting: {
      findUnique: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
    },
    academicVersion: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

import { prisma } from '@sijaku/database';

describe('SettingsService', () => {
  let service: SettingsService;
  const mockActivityLogService = {
    logActivity: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsService,
        {
          provide: ActivityLogService,
          useValue: mockActivityLogService,
        },
      ],
    }).compile();

    service = module.get<SettingsService>(SettingsService);
    jest.clearAllMocks();
  });

  it('defaults registration checks to closed when settings cannot be loaded', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockRejectedValue(
      new Error('database unavailable'),
    );

    await expect(service.isPublicRegistrationEnabled()).resolves.toBe(false);
  });

  it('updates the public registration flag and writes an audit activity', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      id: 'general',
      activeVersionId: 'version-1',
      publicRegistrationEnabled: false,
    });
    (prisma.appSetting.update as jest.Mock).mockResolvedValue({
      publicRegistrationEnabled: true,
    });

    await expect(
      service.updateSecuritySettings(true, {
        userId: 'admin-1',
        actorName: 'Admin',
      }),
    ).resolves.toEqual({ publicRegistrationEnabled: true });

    expect(mockActivityLogService.logActivity).toHaveBeenCalledWith(
      'admin-1',
      expect.anything(),
      'Public account registration enabled',
      expect.objectContaining({
        entityType: 'settings',
        action: 'update-security',
      }),
    );
  });

  it('should return general settings from the active version', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      id: 'general',
      activeVersionId: 'version-1',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
    });
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue({
      id: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(service.getGeneralSettings()).resolves.toEqual({
      activeVersionId: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      semesterLabel: 'Semester Genap 2025/2026',
      pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: {},
    });
  });

  it('should update optimization preferences and log before/after values', async () => {
    (prisma.appSetting.findUnique as jest.Mock)
      .mockResolvedValueOnce({
        id: 'general',
        activeVersionId: 'version-1',
        defaultOptimizationPreset: OptimizationPreset.FAST,
        askOptimizationPresetBeforeStart: true,
        optimizationAdvancedOverrides: { maxIterations: 50000 },
      })
      .mockResolvedValue({
        id: 'general',
        activeVersionId: 'version-1',
        defaultOptimizationPreset: OptimizationPreset.SLOW,
        askOptimizationPresetBeforeStart: false,
        optimizationAdvancedOverrides: { maxIterations: 70000 },
      });
    (prisma.appSetting.update as jest.Mock).mockResolvedValue(undefined);
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue({
      id: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.updateOptimizationPreferences(
        {
          defaultOptimizationPreset: OptimizationPreset.SLOW,
          askOptimizationPresetBeforeStart: false,
          optimizationAdvancedOverrides: { maxIterations: 70000 },
        },
        { userId: 'user-1', actorName: 'Admin' },
      ),
    ).resolves.toMatchObject({
      defaultOptimizationPreset: OptimizationPreset.SLOW,
      askOptimizationPresetBeforeStart: false,
    });

    expect(prisma.appSetting.update).toHaveBeenCalledWith({
      where: { id: 'general' },
      data: {
        defaultOptimizationPreset: OptimizationPreset.SLOW,
        askOptimizationPresetBeforeStart: false,
        optimizationAdvancedOverrides: { maxIterations: 70000 },
      },
    });
    expect(mockActivityLogService.logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.SETTINGS_UPDATED,
      'Optimization preferences updated: SLOW preset without prompt',
      expect.objectContaining({
        action: 'update-optimization-preferences',
        before: {
          defaultOptimizationPreset: OptimizationPreset.FAST,
          askOptimizationPresetBeforeStart: true,
          optimizationAdvancedOverrides: { maxIterations: 50000 },
        },
        after: {
          defaultOptimizationPreset: OptimizationPreset.SLOW,
          askOptimizationPresetBeforeStart: false,
          optimizationAdvancedOverrides: { maxIterations: 70000 },
        },
      }),
    );
  });

  it('should create a new academic version', async () => {
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.academicVersion.create as jest.Mock).mockResolvedValue({
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      createdAt: new Date('2026-06-06T00:00:00.000Z'),
      updatedAt: new Date('2026-06-06T00:00:00.000Z'),
    });

    await expect(
      service.createAcademicVersion({
        academicYear: '2026/2027',
        semesterType: SemesterType.GANJIL,
      }),
    ).resolves.toMatchObject({
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      semesterLabel: 'Semester Ganjil 2026/2027',
    });
  });

  it('should update an inactive academic version and log before/after values', async () => {
    const existingVersion = {
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      createdAt: new Date('2026-06-06T00:00:00.000Z'),
      updatedAt: new Date('2026-06-06T00:00:00.000Z'),
    };
    const updatedVersion = {
      ...existingVersion,
      semesterType: SemesterType.GENAP,
      updatedAt: new Date('2026-06-07T00:00:00.000Z'),
    };

    (prisma.academicVersion.findUnique as jest.Mock)
      .mockResolvedValueOnce(existingVersion)
      .mockResolvedValueOnce(existingVersion);
    (prisma.academicVersion.update as jest.Mock).mockResolvedValue(
      updatedVersion,
    );

    await expect(
      service.updateAcademicVersion(
        'version-2',
        {
          academicYear: '2026/2027',
          semesterType: SemesterType.GENAP,
        },
        { userId: 'user-1', actorName: 'Admin' },
      ),
    ).resolves.toMatchObject({
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GENAP,
      semesterLabel: 'Semester Genap 2026/2027',
    });

    expect(prisma.academicVersion.update).toHaveBeenCalledWith({
      where: { id: 'version-2' },
      data: {
        academicYear: '2026/2027',
        semesterType: SemesterType.GENAP,
      },
    });
    expect(mockActivityLogService.logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.SETTINGS_UPDATED,
      'Academic version updated: Semester Ganjil 2026/2027 -> Semester Genap 2026/2027',
      expect.objectContaining({
        action: 'update-version',
        entityId: 'version-2',
        entityLabel: 'Semester Genap 2026/2027',
        actorName: 'Admin',
        before: {
          academicYear: '2026/2027',
          semesterType: SemesterType.GANJIL,
          isActive: false,
        },
        after: {
          academicYear: '2026/2027',
          semesterType: SemesterType.GENAP,
          isActive: false,
        },
      }),
    );
  });

  it('should update an active academic version', async () => {
    const existingVersion = {
      id: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      isActive: true,
      createdAt: new Date('2026-06-06T00:00:00.000Z'),
      updatedAt: new Date('2026-06-06T00:00:00.000Z'),
    };
    const updatedVersion = {
      ...existingVersion,
      semesterType: SemesterType.GANJIL,
      updatedAt: new Date('2026-06-07T00:00:00.000Z'),
    };

    (prisma.academicVersion.findUnique as jest.Mock)
      .mockResolvedValueOnce(existingVersion)
      .mockResolvedValueOnce(existingVersion);
    (prisma.academicVersion.update as jest.Mock).mockResolvedValue(
      updatedVersion,
    );

    await expect(
      service.updateAcademicVersion('version-1', {
        academicYear: '2025/2026',
        semesterType: SemesterType.GANJIL,
      }),
    ).resolves.toMatchObject({
      id: 'version-1',
      semesterLabel: 'Semester Ganjil 2025/2026',
      isActive: true,
    });
  });

  it('should reject academicYear 2025/2027 when creating a version', async () => {
    await expect(
      service.createAcademicVersion({
        academicYear: '2025/2027',
        semesterType: SemesterType.GENAP,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('should reject academicYear 2025/2027 when updating a version', async () => {
    await expect(
      service.updateAcademicVersion('version-2', {
        academicYear: '2025/2027',
        semesterType: SemesterType.GENAP,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('should reject updating a non-existent academic version', async () => {
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(
      service.updateAcademicVersion('missing', {
        academicYear: '2026/2027',
        semesterType: SemesterType.GENAP,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('should reject updating a version to an existing academicYear and semesterType pair', async () => {
    const existingVersion = {
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      createdAt: new Date('2026-06-06T00:00:00.000Z'),
      updatedAt: new Date('2026-06-06T00:00:00.000Z'),
    };
    const conflictingVersion = {
      id: 'version-3',
      academicYear: '2027/2028',
      semesterType: SemesterType.GENAP,
      isActive: false,
      createdAt: new Date('2026-06-06T00:00:00.000Z'),
      updatedAt: new Date('2026-06-06T00:00:00.000Z'),
    };

    (prisma.academicVersion.findUnique as jest.Mock)
      .mockResolvedValueOnce(existingVersion)
      .mockResolvedValueOnce(conflictingVersion);

    await expect(
      service.updateAcademicVersion('version-2', {
        academicYear: '2027/2028',
        semesterType: SemesterType.GENAP,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('should build derived labels consistently', () => {
    const settings = {
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
    };

    expect(service.buildSemesterLabel(settings)).toBe(
      'Semester Ganjil 2026/2027',
    );
    expect(service.buildPdfTitle(settings)).toBe(
      'Jadwal Perkuliahan TA 2026-2027 Ganjil',
    );
  });

  it('should delete an inactive academic version and write an activity log', async () => {
    const deletedVersion = {
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      createdAt: new Date('2026-06-06T00:00:00.000Z'),
      updatedAt: new Date('2026-06-06T00:00:00.000Z'),
    };

    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      id: 'general',
      activeVersionId: 'version-1',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: null,
    });
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue(
      deletedVersion,
    );
    (prisma.$transaction as jest.Mock).mockImplementation(async (callback) =>
      callback({
        academicVersion: {
          delete: jest.fn().mockResolvedValue(deletedVersion),
        },
      }),
    );

    await expect(
      service.deleteAcademicVersion('version-2', {
        userId: 'user-1',
        actorName: 'Admin',
      }),
    ).resolves.toMatchObject({
      id: 'version-2',
      semesterLabel: 'Semester Ganjil 2026/2027',
      isActive: false,
    });

    expect(mockActivityLogService.logActivity).toHaveBeenCalledWith(
      'user-1',
      ActivityType.SETTINGS_UPDATED,
      'Academic version deleted: Semester Ganjil 2026/2027',
      expect.objectContaining({
        action: 'delete-version',
        entityId: 'version-2',
        entityLabel: 'Semester Ganjil 2026/2027',
        actorName: 'Admin',
        before: expect.objectContaining({
          academicYear: '2026/2027',
          semesterType: SemesterType.GANJIL,
          isActive: false,
        }),
      }),
    );
  });

  it('should reject deleting the active academic version', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      id: 'general',
      activeVersionId: 'version-1',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: null,
    });
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue({
      id: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.deleteAcademicVersion('version-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('should reject deleting a non-existent academic version', async () => {
    (prisma.appSetting.findUnique as jest.Mock).mockResolvedValue({
      id: 'general',
      activeVersionId: 'version-1',
    });
    (prisma.academicVersion.findUnique as jest.Mock).mockResolvedValue(null);

    await expect(
      service.deleteAcademicVersion('missing'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
