import { BadRequestException, Injectable } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import type { AppSetting } from '@sijaku/database';
import { ActivityType, SemesterType } from '@sijaku/database';
import {
  GeneralSettingsDto,
  UpdateGeneralSettingsDto,
} from './dto/general-settings.dto';
import { ActivityLogService } from '../common/activity-log.service';
import { semesterToReadable } from '../common/activity-log.helpers';

const GENERAL_SETTINGS_ID = 'general';
const DEFAULT_ACADEMIC_YEAR = '2025/2026';
const DEFAULT_SEMESTER_TYPE = SemesterType.GENAP;
const ACADEMIC_YEAR_REGEX = /^\d{4}\/\d{4}$/;

type GeneralSettingsSource = Pick<AppSetting, 'academicYear' | 'semesterType'>;

@Injectable()
export class SettingsService {
  constructor(private readonly activityLogService: ActivityLogService) {}

  async getGeneralSettings(): Promise<GeneralSettingsDto> {
    const settings = await this.ensureGeneralSettings();

    return this.toGeneralSettingsDto(settings);
  }

  async updateGeneralSettings(
    dto: UpdateGeneralSettingsDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<GeneralSettingsDto> {
    this.validateAcademicYear(dto.academicYear);

    const previous = await this.ensureGeneralSettings();

    const settings = await prisma.appSetting.upsert({
      where: { id: GENERAL_SETTINGS_ID },
      update: {
        academicYear: dto.academicYear,
        semesterType: dto.semesterType,
      },
      create: {
        id: GENERAL_SETTINGS_ID,
        academicYear: dto.academicYear,
        semesterType: dto.semesterType,
      },
    });

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      `General settings updated: Semester ${semesterToReadable(previous.semesterType)} ${previous.academicYear} -> Semester ${semesterToReadable(settings.semesterType)} ${settings.academicYear}`,
      {
        entityType: 'settings',
        entityId: settings.id,
        entityLabel: 'General Settings',
        action: 'update',
        actorName: actor?.actorName ?? null,
        before: {
          academicYear: previous.academicYear,
          semesterType: previous.semesterType,
        },
        after: {
          academicYear: settings.academicYear,
          semesterType: settings.semesterType,
        },
      },
    );

    return this.toGeneralSettingsDto(settings);
  }

  buildSemesterLabel(settings: GeneralSettingsSource): string {
    return `Semester ${this.toSemesterTitleCase(settings.semesterType)} ${settings.academicYear}`;
  }

  buildPdfTitle(settings: GeneralSettingsSource): string {
    const academicYearForPdf = settings.academicYear.replace('/', '-');
    return `Jadwal Perkuliahan TA ${academicYearForPdf} ${this.toSemesterTitleCase(settings.semesterType)}`;
  }

  private async ensureGeneralSettings(): Promise<AppSetting> {
    return prisma.appSetting.upsert({
      where: { id: GENERAL_SETTINGS_ID },
      update: {},
      create: {
        id: GENERAL_SETTINGS_ID,
        academicYear: DEFAULT_ACADEMIC_YEAR,
        semesterType: DEFAULT_SEMESTER_TYPE,
      },
    });
  }

  private toGeneralSettingsDto(settings: GeneralSettingsSource): GeneralSettingsDto {
    return {
      academicYear: settings.academicYear,
      semesterType: settings.semesterType,
      semesterLabel: this.buildSemesterLabel(settings),
      pdfTitle: this.buildPdfTitle(settings),
    };
  }

  private validateAcademicYear(academicYear: string): void {
    if (!ACADEMIC_YEAR_REGEX.test(academicYear)) {
      throw new BadRequestException(
        'academicYear must be in YYYY/YYYY format',
      );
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
