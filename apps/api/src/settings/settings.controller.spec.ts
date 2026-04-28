import { Test, TestingModule } from '@nestjs/testing';
import { SemesterType } from '@sijaku/database';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

describe('SettingsController', () => {
  let controller: SettingsController;
  const mockSettingsService = {
    getGeneralSettings: jest.fn(),
    updateGeneralSettings: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        {
          provide: SettingsService,
          useValue: mockSettingsService,
        },
      ],
    }).compile();

    controller = module.get<SettingsController>(SettingsController);
    jest.clearAllMocks();
  });

  it('should return general settings', async () => {
    const payload = {
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      semesterLabel: 'Semester Genap 2025/2026',
      pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
    };
    mockSettingsService.getGeneralSettings.mockResolvedValue(payload);

    await expect(controller.getGeneralSettings()).resolves.toEqual(payload);
  });

  it('should update general settings', async () => {
    const payload = {
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
    };
    mockSettingsService.updateGeneralSettings.mockResolvedValue(payload);

    await expect(
      controller.updateGeneralSettings(
        { session: { user: { id: 'user-1', name: 'Admin' } } } as any,
        {
          academicYear: '2026/2027',
          semesterType: SemesterType.GANJIL,
        },
      ),
    ).resolves.toEqual(payload);
  });
});
