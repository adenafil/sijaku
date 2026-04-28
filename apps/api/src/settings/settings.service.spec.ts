import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SemesterType } from '@sijaku/database';
import { SettingsService } from './settings.service';
import { ActivityLogService } from '../common/activity-log.service';

jest.mock('@sijaku/database', () => ({
  ...jest.requireActual('@sijaku/database'),
  prisma: {
    appSetting: {
      upsert: jest.fn(),
    },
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

  it('should return default singleton settings from the database row', async () => {
    (prisma.appSetting.upsert as jest.Mock).mockResolvedValue({
      id: 'general',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(service.getGeneralSettings()).resolves.toEqual({
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      semesterLabel: 'Semester Genap 2025/2026',
      pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
    });
  });

  it('should update academic year and semester type', async () => {
    (prisma.appSetting.upsert as jest.Mock).mockResolvedValue({
      id: 'general',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.updateGeneralSettings({
        academicYear: '2026/2027',
        semesterType: SemesterType.GANJIL,
      }),
    ).resolves.toEqual({
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
    });
  });

  it('should accept academicYear 2025/2026', async () => {
    (prisma.appSetting.upsert as jest.Mock).mockResolvedValue({
      id: 'general',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.updateGeneralSettings({
        academicYear: '2025/2026',
        semesterType: SemesterType.GENAP,
      }),
    ).resolves.toMatchObject({
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
    });
  });

  it('should reject academicYear 2025/2027', async () => {
    await expect(
      service.updateGeneralSettings({
        academicYear: '2025/2027',
        semesterType: SemesterType.GENAP,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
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
});
