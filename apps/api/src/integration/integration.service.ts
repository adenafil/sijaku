import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ActivityType,
  OptimizationStatus,
  Prisma,
  prisma,
  type DayOfWeek,
  type SemesterType,
} from '@sijaku/database';
import { ActivityLogService } from '../common/activity-log.service';
import {
  calculateEndTimeWithBreaks,
  dayToReadable,
  slotToTime,
} from '../common/schedule-time';
import { SettingsService } from '../settings/settings.service';
import {
  buildIntegrationApiKeyPreview,
  compareIntegrationApiKey,
  generateIntegrationApiKey,
} from './integration-key.helper';
import {
  getCourseProgramStudis,
  getPrimaryCourseProgramStudi,
} from '../common/helpers/course-program-studi.helper';
import type {
  IntegrationScheduleItemDto,
  IntegrationSettingsDto,
  RegenerateIntegrationApiKeyResponseDto,
} from './dto/integration.dto';

const GENERAL_SETTINGS_ID = 'general';
const INTEGRATION_SCHEDULE_INCLUDE: any = {
  course: {
    include: {
      courseClasses: {
        include: {
          prodi: true,
        },
      },
    },
  },
  lecturer: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  room: {
    select: {
      id: true,
      code: true,
      name: true,
      capacity: true,
      location: true,
      type: true,
    },
  },
};

type IntegrationScheduleEntry = any;

type IntegrationAppSettings = Pick<
  Prisma.AppSettingGetPayload<Record<string, never>>,
  | 'integrationApiKeyHash'
  | 'integrationApiKeyPrefix'
  | 'integrationApiKeyLastFour'
  | 'integrationApiKeyCreatedAt'
  | 'integrationApiKeyLastUsedAt'
>;

@Injectable()
export class IntegrationService {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  async getIntegrationSettings(): Promise<IntegrationSettingsDto> {
    const settings = await this.getIntegrationSettingsRecord();
    return this.toIntegrationSettingsDto(settings);
  }

  async regenerateIntegrationApiKey(
    actor?: { userId?: string | null; actorName?: string | null },
  ): Promise<RegenerateIntegrationApiKeyResponseDto> {
    const settings = await this.getIntegrationSettingsRecord();
    const previous = this.toIntegrationSettingsDto(settings);
    const nextKey = generateIntegrationApiKey();
    const now = new Date();
    const hadExistingKey = Boolean(settings.integrationApiKeyHash);

    await prisma.appSetting.update({
      where: { id: GENERAL_SETTINGS_ID },
      data: {
        integrationApiKeyHash: nextKey.hash,
        integrationApiKeyPrefix: nextKey.prefix,
        integrationApiKeyLastFour: nextKey.lastFour,
        integrationApiKeyCreatedAt: now,
        integrationApiKeyLastUsedAt: null,
      },
    });

    const response: RegenerateIntegrationApiKeyResponseDto = {
      hasActiveKey: true,
      keyPreview: buildIntegrationApiKeyPreview(nextKey.prefix, nextKey.lastFour),
      keyPrefix: nextKey.prefix,
      keyLastFour: nextKey.lastFour,
      keyCreatedAt: now,
      keyLastUsedAt: null,
      apiKey: nextKey.apiKey,
    };

    await this.activityLogService.logActivity(
      actor?.userId ?? null,
      ActivityType.SETTINGS_UPDATED,
      hadExistingKey
        ? 'Integration API key regenerated'
        : 'Integration API key generated',
      {
        entityType: 'settings',
        entityId: GENERAL_SETTINGS_ID,
        entityLabel: 'Integration API key',
        action: hadExistingKey
          ? 'regenerate-integration-api-key'
          : 'generate-integration-api-key',
        actorName: actor?.actorName ?? null,
        before: previous,
        after: {
          hasActiveKey: response.hasActiveKey,
          keyPreview: response.keyPreview,
          keyPrefix: response.keyPrefix,
          keyLastFour: response.keyLastFour,
          keyCreatedAt: response.keyCreatedAt,
          keyLastUsedAt: response.keyLastUsedAt,
        },
      },
    );

    return response;
  }

  async validateIntegrationApiKey(apiKey: string): Promise<void> {
    const settings = await this.getIntegrationSettingsRecord();

    if (!settings.integrationApiKeyHash) {
      throw new UnauthorizedException('Integration API key has not been configured');
    }

    const isValid = compareIntegrationApiKey(
      apiKey,
      settings.integrationApiKeyHash,
    );

    if (!isValid) {
      throw new UnauthorizedException('Invalid integration API key');
    }

    await prisma.appSetting.update({
      where: { id: GENERAL_SETTINGS_ID },
      data: { integrationApiKeyLastUsedAt: new Date() },
    });
  }

  async getSchedules(
    optimizationId?: string,
    day?: DayOfWeek,
  ): Promise<IntegrationScheduleItemDto[]> {
    const optimization = optimizationId
      ? await this.getOptimizationRecord(optimizationId)
      : await this.getLatestCompletedOptimizationRecord();

    const entries = await prisma.scheduleEntry.findMany({
      where: {
        versionId: optimization.version.id,
        optimizationId: optimization.id,
        ...(day ? { day } : {}),
      },
      include: INTEGRATION_SCHEDULE_INCLUDE,
      orderBy: [{ day: 'asc' }, { startSlot: 'asc' }],
    });

    if (entries.length === 0 && !day) {
      throw new NotFoundException(
        optimizationId
          ? `No schedule entries found for optimization result with ID ${optimization.id}`
          : 'Latest completed optimization does not have schedule entries',
      );
    }

    return entries.map((entry) =>
      this.toScheduleItem(entry, optimization.id, optimization.version),
    );
  }

  private async getIntegrationSettingsRecord(): Promise<IntegrationAppSettings> {
    await this.settingsService.getActiveVersionId();

    const settings = await prisma.appSetting.findUnique({
      where: { id: GENERAL_SETTINGS_ID },
      select: {
        integrationApiKeyHash: true,
        integrationApiKeyPrefix: true,
        integrationApiKeyLastFour: true,
        integrationApiKeyCreatedAt: true,
        integrationApiKeyLastUsedAt: true,
      },
    });

    if (!settings) {
      throw new NotFoundException('General settings not found');
    }

    return settings;
  }

  private toIntegrationSettingsDto(
    settings: IntegrationAppSettings,
  ): IntegrationSettingsDto {
    return {
      hasActiveKey: Boolean(settings.integrationApiKeyHash),
      keyPreview: buildIntegrationApiKeyPreview(
        settings.integrationApiKeyPrefix,
        settings.integrationApiKeyLastFour,
      ),
      keyPrefix: settings.integrationApiKeyPrefix,
      keyLastFour: settings.integrationApiKeyLastFour,
      keyCreatedAt: settings.integrationApiKeyCreatedAt,
      keyLastUsedAt: settings.integrationApiKeyLastUsedAt,
    };
  }

  private toScheduleItem(
    entry: IntegrationScheduleEntry,
    optimizationId: string,
    version: { id: string; academicYear: string; semesterType: SemesterType },
  ): IntegrationScheduleItemDto {
    const startTime = entry.startTime || slotToTime(entry.startSlot);
    const endTime =
      entry.endTime || calculateEndTimeWithBreaks(startTime, entry.duration);

    return {
      versionId: version.id,
      academicYear: version.academicYear,
      semesterType: version.semesterType,
      optimizationId,
      day: entry.day,
      dayLabel: dayToReadable(entry.day as DayOfWeek),
      startSlot: entry.startSlot,
      duration: entry.duration,
      startTime,
      endTime,
      timeRange: `${startTime}-${endTime}`,
      roomId: entry.room.id,
      roomCode: entry.room.code,
      roomName: entry.room.name,
      roomCapacity: entry.room.capacity,
      roomLocation: entry.room.location,
      roomType: entry.room.type,
      courseId: entry.course.id,
      courseCode: entry.course.code,
      courseName: entry.course.name,
      classLabel: entry.course.kelas,
      participantCount: entry.course.peserta,
      sourceCourseCode: entry.courseCode,
      lecturerId: entry.lecturer.id,
      lecturerCode: entry.lecturer.code,
      lecturerName: entry.lecturer.name,
      sourceLecturerCode: entry.lecturerCode,
      programStudiId: getPrimaryCourseProgramStudi(entry.course)?.id ?? '',
      programStudiCode: getPrimaryCourseProgramStudi(entry.course)?.code ?? '',
      programStudiName: getCourseProgramStudis(entry.course).map((item) => item.name).filter(Boolean).join(', '),
      sourceRoomCode: entry.roomCode,
      isOptimized: entry.isOptimized,
      isManualEdit: entry.isManualEdit,
    };
  }

  private async getOptimizationRecord(optimizationId: string) {
    const optimization = await prisma.optimizationResult.findUnique({
      where: { id: optimizationId },
      include: {
        version: true,
      },
    });

    if (!optimization) {
      throw new NotFoundException(
        `Optimization result with ID ${optimizationId} not found`,
      );
    }

    return optimization;
  }

  private async getLatestCompletedOptimizationRecord() {
    const optimization = await prisma.optimizationResult.findFirst({
      where: {
        status: OptimizationStatus.COMPLETED,
      },
      include: {
        version: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    if (!optimization) {
      throw new NotFoundException('No completed optimization result found');
    }

    return optimization;
  }
}
