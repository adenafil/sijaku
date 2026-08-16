import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma, prisma } from '@sijaku/database';
import type { AcademicVersion, AppSetting } from '@sijaku/database';
import { ActivityType, SemesterType } from '@sijaku/database';
import {
  AcademicVersionDto,
  CreateAcademicVersionDto,
  GeneralSettingsDto,
  UpdateAcademicVersionDto,
  UpdateOptimizationPreferencesDto,
  type OptimizationAdvancedOverridesDto,
} from './dto/general-settings.dto';
import { ActivityLogService } from '../common/activity-log.service';
import { semesterToReadable } from '../common/activity-log.helpers';
import {
  OptimizationPreset,
  resolveOptimizationPreset,
} from '../optimization/helpers/optimization-preset.helper';

const GENERAL_SETTINGS_ID = 'general';
const DEFAULT_ACADEMIC_YEAR = '2025/2026';
const DEFAULT_SEMESTER_TYPE = SemesterType.GENAP;
const ACADEMIC_YEAR_REGEX = /^\d{4}\/\d{4}$/;

type VersionSource = Pick<
  AcademicVersion,
  | 'id'
  | 'academicYear'
  | 'semesterType'
  | 'isActive'
  | 'createdAt'
  | 'updatedAt'
>;

type SettingsActor = {
  userId?: string | null;
  actorName?: string | null;
};

function normalizeOptimizationAdvancedOverrides(
  value: unknown,
): OptimizationAdvancedOverridesDto {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as OptimizationAdvancedOverridesDto;
}

function toOptimizationAdvancedOverridesJson(
  value?: OptimizationAdvancedOverridesDto,
): Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput {
  if (!value) {
    return Prisma.DbNull;
  }

  const normalized = normalizeOptimizationAdvancedOverrides(value);

  return Object.keys(normalized).length > 0
    ? (normalized as Prisma.InputJsonValue)
    : Prisma.DbNull;
}

@Injectable()
export class SettingsService {
  constructor(private readonly activityLogService: ActivityLogService) {}

  async getGeneralSettings(): Promise<GeneralSettingsDto> {
    const settings = await this.ensureGeneralSettings();
    const version = await this.getActiveVersion();

    return {
      activeVersionId: version.id,
      academicYear: version.academicYear,
      semesterType: version.semesterType,
      semesterLabel: this.buildSemesterLabel(version),
      pdfTitle: this.buildPdfTitle(version),
      defaultOptimizationPreset: resolveOptimizationPreset(
        settings.defaultOptimizationPreset,
      ),
      askOptimizationPresetBeforeStart:
        settings.askOptimizationPresetBeforeStart,
      optimizationAdvancedOverrides: normalizeOptimizationAdvancedOverrides(
        settings.optimizationAdvancedOverrides,
      ),
    };
  }

  async getSecuritySettings() {
    const settings = await this.ensureGeneralSettings();
    return {
      publicRegistrationEnabled: settings.publicRegistrationEnabled,
    };
  }

  async isPublicRegistrationEnabled(): Promise<boolean> {
    try {
      const settings = await this.ensureGeneralSettings();
      return settings.publicRegistrationEnabled;
    } catch {
      return false;
    }
  }

  async updateSecuritySettings(
    publicRegistrationEnabled: boolean,
    actor: SettingsActor,
  ) {
    await this.ensureGeneralSettings();
    const updated = await prisma.appSetting.update({
      where: { id: GENERAL_SETTINGS_ID },
      data: { publicRegistrationEnabled },
    });

    await this.activityLogService.logActivity(
      actor.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      publicRegistrationEnabled
        ? 'Public account registration enabled'
        : 'Public account registration disabled',
      {
        entityType: 'settings',
        action: 'update-security',
        actorName: actor.actorName ?? null,
        details: { publicRegistrationEnabled },
      },
    );

    return {
      publicRegistrationEnabled: updated.publicRegistrationEnabled,
    };
  }

  async updateOptimizationPreferences(
    dto: UpdateOptimizationPreferencesDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<GeneralSettingsDto> {
    const settings = await this.ensureGeneralSettings();
    const previousPreset = resolveOptimizationPreset(
      settings.defaultOptimizationPreset,
    );
    const nextPreset = resolveOptimizationPreset(dto.defaultOptimizationPreset);
    const previousOverrides = normalizeOptimizationAdvancedOverrides(
      settings.optimizationAdvancedOverrides,
    );

    const nextOverrides =
      dto.optimizationAdvancedOverrides === undefined
        ? previousOverrides
        : normalizeOptimizationAdvancedOverrides(
            dto.optimizationAdvancedOverrides,
          );

    await prisma.appSetting.update({
      where: { id: GENERAL_SETTINGS_ID },
      data: {
        defaultOptimizationPreset: nextPreset,
        askOptimizationPresetBeforeStart: dto.askOptimizationPresetBeforeStart,
        optimizationAdvancedOverrides:
          toOptimizationAdvancedOverridesJson(nextOverrides),
      },
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      `Optimization preferences updated: ${nextPreset} preset${dto.askOptimizationPresetBeforeStart ? ' with prompt' : ' without prompt'}`,
      {
        entityType: 'settings',
        entityId: GENERAL_SETTINGS_ID,
        entityLabel: 'Optimization preferences',
        action: 'update-optimization-preferences',
        actorName: actor?.actorName ?? null,
        before: {
          defaultOptimizationPreset: previousPreset,
          askOptimizationPresetBeforeStart:
            settings.askOptimizationPresetBeforeStart,
          optimizationAdvancedOverrides: previousOverrides,
        },
        after: {
          defaultOptimizationPreset: nextPreset,
          askOptimizationPresetBeforeStart:
            dto.askOptimizationPresetBeforeStart,
          optimizationAdvancedOverrides: nextOverrides,
        },
      },
    );

    return this.getGeneralSettings();
  }

  async getActiveVersionId(): Promise<string> {
    const settings = await this.ensureGeneralSettings();
    return settings.activeVersionId;
  }

  async getActiveVersion(): Promise<AcademicVersion> {
    const settings = await this.ensureGeneralSettings();
    const version = await prisma.academicVersion.findUnique({
      where: { id: settings.activeVersionId },
    });

    if (version) {
      return version;
    }

    const fallbackVersion = await prisma.academicVersion.create({
      data: {
        academicYear: DEFAULT_ACADEMIC_YEAR,
        semesterType: DEFAULT_SEMESTER_TYPE,
        isActive: true,
      },
    });

    await prisma.appSetting.update({
      where: { id: GENERAL_SETTINGS_ID },
      data: { activeVersionId: fallbackVersion.id },
    });

    return fallbackVersion;
  }

  async listAcademicVersions(): Promise<AcademicVersionDto[]> {
    await this.ensureGeneralSettings();

    const versions = await prisma.academicVersion.findMany({
      orderBy: [
        { academicYear: 'desc' },
        { semesterType: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return versions.map((version) => this.toAcademicVersionDto(version));
  }

  async createAcademicVersion(
    dto: CreateAcademicVersionDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<AcademicVersionDto> {
    this.validateAcademicYear(dto.academicYear);

    const existing = await prisma.academicVersion.findUnique({
      where: {
        academicYear_semesterType: {
          academicYear: dto.academicYear,
          semesterType: dto.semesterType,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Academic version ${dto.academicYear} ${semesterToReadable(dto.semesterType)} already exists`,
      );
    }

    const version = await prisma.academicVersion.create({
      data: {
        academicYear: dto.academicYear,
        semesterType: dto.semesterType,
        isActive: false,
      },
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      `Academic version created: Semester ${semesterToReadable(version.semesterType)} ${version.academicYear}`,
      {
        entityType: 'settings',
        entityId: version.id,
        entityLabel: this.buildSemesterLabel(version),
        action: 'create-version',
        actorName: actor?.actorName ?? null,
        after: {
          academicYear: version.academicYear,
          semesterType: version.semesterType,
          isActive: version.isActive,
        },
      },
    );

    return this.toAcademicVersionDto(version);
  }

  async updateAcademicVersion(
    versionId: string,
    dto: UpdateAcademicVersionDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<AcademicVersionDto> {
    this.validateAcademicYear(dto.academicYear);

    const existingVersion = await prisma.academicVersion.findUnique({
      where: { id: versionId },
    });

    if (!existingVersion) {
      throw new ConflictException(`Academic version ${versionId} not found`);
    }

    const conflictingVersion = await prisma.academicVersion.findUnique({
      where: {
        academicYear_semesterType: {
          academicYear: dto.academicYear,
          semesterType: dto.semesterType,
        },
      },
    });

    if (conflictingVersion && conflictingVersion.id !== versionId) {
      throw new ConflictException(
        `Academic version ${dto.academicYear} ${semesterToReadable(dto.semesterType)} already exists`,
      );
    }

    const updatedVersion = await prisma.academicVersion.update({
      where: { id: versionId },
      data: {
        academicYear: dto.academicYear,
        semesterType: dto.semesterType,
      },
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      `Academic version updated: ${this.buildSemesterLabel(existingVersion)} -> ${this.buildSemesterLabel(updatedVersion)}`,
      {
        entityType: 'settings',
        entityId: updatedVersion.id,
        entityLabel: this.buildSemesterLabel(updatedVersion),
        action: 'update-version',
        actorName: actor?.actorName ?? null,
        before: {
          academicYear: existingVersion.academicYear,
          semesterType: existingVersion.semesterType,
          isActive: existingVersion.isActive,
        },
        after: {
          academicYear: updatedVersion.academicYear,
          semesterType: updatedVersion.semesterType,
          isActive: updatedVersion.isActive,
        },
      },
    );

    return this.toAcademicVersionDto(updatedVersion);
  }

  async activateAcademicVersion(
    versionId: string,
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<GeneralSettingsDto> {
    await this.ensureGeneralSettings();

    const targetVersion = await prisma.academicVersion.findUnique({
      where: { id: versionId },
    });

    if (!targetVersion) {
      throw new ConflictException(`Academic version ${versionId} not found`);
    }

    const previousVersion = await this.getActiveVersion();

    await prisma.$transaction([
      prisma.academicVersion.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      }),
      prisma.academicVersion.update({
        where: { id: versionId },
        data: { isActive: true },
      }),
      prisma.appSetting.upsert({
        where: { id: GENERAL_SETTINGS_ID },
        update: { activeVersionId: versionId },
        create: {
          id: GENERAL_SETTINGS_ID,
          activeVersionId: versionId,
          defaultOptimizationPreset: OptimizationPreset.FAST,
          askOptimizationPresetBeforeStart: true,
          optimizationAdvancedOverrides: Prisma.DbNull,
          integrationApiKeyHash: null,
          integrationApiKeyPrefix: null,
          integrationApiKeyLastFour: null,
          integrationApiKeyCreatedAt: null,
          integrationApiKeyLastUsedAt: null,
        },
      }),
    ]);

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      `Active academic version changed: ${this.buildSemesterLabel(previousVersion)} -> ${this.buildSemesterLabel(targetVersion)}`,
      {
        entityType: 'settings',
        entityId: versionId,
        entityLabel: this.buildSemesterLabel(targetVersion),
        action: 'activate-version',
        actorName: actor?.actorName ?? null,
        before: {
          activeVersionId: previousVersion.id,
          academicYear: previousVersion.academicYear,
          semesterType: previousVersion.semesterType,
        },
        after: {
          activeVersionId: targetVersion.id,
          academicYear: targetVersion.academicYear,
          semesterType: targetVersion.semesterType,
        },
      },
    );

    return this.getGeneralSettings();
  }

  async deleteAcademicVersion(
    versionId: string,
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<AcademicVersionDto> {
    const settings = await this.ensureGeneralSettings();

    const targetVersion = await prisma.academicVersion.findUnique({
      where: { id: versionId },
    });

    if (!targetVersion) {
      throw new ConflictException(`Academic version ${versionId} not found`);
    }

    if (targetVersion.isActive || settings.activeVersionId === versionId) {
      throw new ConflictException('Active academic version cannot be deleted');
    }

    const deletedVersion = await prisma.$transaction(async (tx) => {
      const deleted = await tx.academicVersion.delete({
        where: { id: versionId },
      });

      return deleted;
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      `Academic version deleted: ${this.buildSemesterLabel(deletedVersion)}`,
      {
        entityType: 'settings',
        entityId: deletedVersion.id,
        entityLabel: this.buildSemesterLabel(deletedVersion),
        action: 'delete-version',
        actorName: actor?.actorName ?? null,
        before: {
          academicYear: deletedVersion.academicYear,
          semesterType: deletedVersion.semesterType,
          isActive: deletedVersion.isActive,
        },
      },
    );

    return this.toAcademicVersionDto(deletedVersion);
  }

  buildSemesterLabel(
    settings: Pick<AcademicVersion, 'academicYear' | 'semesterType'>,
  ): string {
    return `Semester ${this.toSemesterTitleCase(settings.semesterType)} ${settings.academicYear}`;
  }

  buildPdfTitle(
    settings: Pick<AcademicVersion, 'academicYear' | 'semesterType'>,
  ): string {
    const academicYearForPdf = settings.academicYear.replace('/', '-');
    return `Jadwal Perkuliahan TA ${academicYearForPdf} ${this.toSemesterTitleCase(settings.semesterType)}`;
  }

  private async ensureGeneralSettings(): Promise<AppSetting> {
    const existing = await prisma.appSetting.findUnique({
      where: { id: GENERAL_SETTINGS_ID },
    });

    if (existing) {
      return existing;
    }

    let activeVersion = await prisma.academicVersion.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });

    if (!activeVersion) {
      activeVersion = await prisma.academicVersion.create({
        data: {
          academicYear: DEFAULT_ACADEMIC_YEAR,
          semesterType: DEFAULT_SEMESTER_TYPE,
          isActive: true,
        },
      });
    }

    return prisma.appSetting.create({
      data: {
        id: GENERAL_SETTINGS_ID,
        activeVersionId: activeVersion.id,
        defaultOptimizationPreset: OptimizationPreset.FAST,
        askOptimizationPresetBeforeStart: true,
        optimizationAdvancedOverrides: Prisma.DbNull,
        publicRegistrationEnabled: false,
        integrationApiKeyHash: null,
        integrationApiKeyPrefix: null,
        integrationApiKeyLastFour: null,
        integrationApiKeyCreatedAt: null,
        integrationApiKeyLastUsedAt: null,
      },
    });
  }

  private toAcademicVersionDto(version: VersionSource): AcademicVersionDto {
    return {
      id: version.id,
      academicYear: version.academicYear,
      semesterType: version.semesterType,
      isActive: version.isActive,
      semesterLabel: this.buildSemesterLabel(version),
      pdfTitle: this.buildPdfTitle(version),
      createdAt: version.createdAt,
      updatedAt: version.updatedAt,
    };
  }

  private validateAcademicYear(academicYear: string): void {
    if (!ACADEMIC_YEAR_REGEX.test(academicYear)) {
      throw new BadRequestException('academicYear must be in YYYY/YYYY format');
    }

    const [startYearRaw, endYearRaw] = academicYear.split('/');
    const startYear = Number.parseInt(startYearRaw, 10);
    const endYear = Number.parseInt(endYearRaw, 10);

    if (endYear !== startYear + 1) {
      throw new BadRequestException(
        'academicYear second year must be exactly the first year plus one',
      );
    }
  }

  private toSemesterTitleCase(semesterType: SemesterType): string {
    return semesterType === SemesterType.GANJIL ? 'Ganjil' : 'Genap';
  }
}
