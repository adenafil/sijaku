import { Test, TestingModule } from '@nestjs/testing';
import { SemesterType } from '@sijaku/database';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { OptimizationPreset } from '../optimization/helpers/optimization-preset.helper';

describe('SettingsController', () => {
  let controller: SettingsController;
  const mockSettingsService = {
    isPublicRegistrationEnabled: jest.fn(),
    getGeneralSettings: jest.fn(),
    getSecuritySettings: jest.fn(),
    updateSecuritySettings: jest.fn(),
    updateOptimizationPreferences: jest.fn(),
    listAcademicVersions: jest.fn(),
    createAcademicVersion: jest.fn(),
    updateAcademicVersion: jest.fn(),
    activateAcademicVersion: jest.fn(),
    deleteAcademicVersion: jest.fn(),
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

  it('should expose public registration availability without other settings', async () => {
    mockSettingsService.isPublicRegistrationEnabled.mockResolvedValue(true);

    await expect(controller.getPublicRegistrationStatus()).resolves.toEqual({
      publicRegistrationEnabled: true,
    });
  });

  it('should return general settings', async () => {
    const payload = {
      activeVersionId: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      semesterLabel: 'Semester Genap 2025/2026',
      pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: {},
    };
    mockSettingsService.getGeneralSettings.mockResolvedValue(payload);

    await expect(controller.getGeneralSettings()).resolves.toEqual(payload);
  });

  it('should list academic versions', async () => {
    const payload = [
      {
        id: 'version-1',
        academicYear: '2025/2026',
        semesterType: SemesterType.GENAP,
        isActive: true,
        semesterLabel: 'Semester Genap 2025/2026',
        pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    mockSettingsService.listAcademicVersions.mockResolvedValue(payload);

    await expect(controller.listAcademicVersions()).resolves.toEqual(payload);
  });

  it('should update optimization preferences', async () => {
    const payload = {
      activeVersionId: 'version-1',
      academicYear: '2025/2026',
      semesterType: SemesterType.GENAP,
      semesterLabel: 'Semester Genap 2025/2026',
      pdfTitle: 'Jadwal Perkuliahan TA 2025-2026 Genap',
      defaultOptimizationPreset: OptimizationPreset.MEDIUM,
      askOptimizationPresetBeforeStart: false,
      optimizationAdvancedOverrides: { maxIterations: 55000 },
    };
    mockSettingsService.updateOptimizationPreferences.mockResolvedValue(payload);

    await expect(
      controller.updateOptimizationPreferences(
        { session: { user: { id: 'user-1', name: 'Admin' } } } as any,
        {
          defaultOptimizationPreset: OptimizationPreset.MEDIUM,
          askOptimizationPresetBeforeStart: false,
          optimizationAdvancedOverrides: { maxIterations: 55000 },
        },
      ),
    ).resolves.toEqual(payload);
  });

  it('should create an academic version', async () => {
    const payload = {
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockSettingsService.createAcademicVersion.mockResolvedValue(payload);

    await expect(
      controller.createAcademicVersion(
        { session: { user: { id: 'user-1', name: 'Admin' } } } as any,
        {
          academicYear: '2026/2027',
          semesterType: SemesterType.GANJIL,
        },
      ),
    ).resolves.toEqual(payload);
  });

  it('should activate an academic version', async () => {
    const payload = {
      activeVersionId: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      defaultOptimizationPreset: OptimizationPreset.FAST,
      askOptimizationPresetBeforeStart: true,
      optimizationAdvancedOverrides: {},
    };
    mockSettingsService.activateAcademicVersion.mockResolvedValue(payload);

    await expect(
      controller.activateAcademicVersion(
        { session: { user: { id: 'user-1', name: 'Admin' } } } as any,
        'version-2',
      ),
    ).resolves.toEqual(payload);
  });

  it('should update an academic version', async () => {
    const payload = {
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GENAP,
      isActive: false,
      semesterLabel: 'Semester Genap 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Genap',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockSettingsService.updateAcademicVersion.mockResolvedValue(payload);

    await expect(
      controller.updateAcademicVersion(
        { session: { user: { id: 'user-1', name: 'Admin' } } } as any,
        'version-2',
        {
          academicYear: '2026/2027',
          semesterType: SemesterType.GENAP,
        },
      ),
    ).resolves.toEqual(payload);
  });

  it('should delete an inactive academic version', async () => {
    const payload = {
      id: 'version-2',
      academicYear: '2026/2027',
      semesterType: SemesterType.GANJIL,
      isActive: false,
      semesterLabel: 'Semester Ganjil 2026/2027',
      pdfTitle: 'Jadwal Perkuliahan TA 2026-2027 Ganjil',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockSettingsService.deleteAcademicVersion.mockResolvedValue(payload);

    await expect(
      controller.deleteAcademicVersion(
        { session: { user: { id: 'user-1', name: 'Admin' } } } as any,
        'version-2',
      ),
    ).resolves.toEqual(payload);
  });
});
