import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { prisma } from '@sijaku/database';
import { OptimizationStatus, Prisma } from '@sijaku/database';
import Redis from 'ioredis';
import { chromium } from 'playwright';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  OptimizationProgressDto,
} from './dto/optimization.dto';
import {
  renderTimetablePdfHtml,
} from './pdf/timetable-pdf.renderer';
import { SettingsService } from '../settings/settings.service';
import { ActivityLogService } from '../common/activity-log.service';
import {
  normalizeOptimizationParameters,
} from './helpers/optimization-parameters.helper';
import {
  applyOptimizationAdvancedOverrides,
  resolveOptimizationPreset,
} from './helpers/optimization-preset.helper';
import {
  calculateOptimizationProgress,
  parseRedisProgress,
} from './helpers/optimization-progress.helper';
import {
  buildTimetablePdfEntries,
  buildTimetablePdfFilename,
  groupTimetablePdfClasses,
} from './helpers/optimization-export.helper';
import {
  TimetablePdfBasis,
  TimetablePdfVariant,
  RedisOptimizationProgress,
} from './types/optimization-internal.types';
import {
  buildOptimizationCancelledActivity,
  buildOptimizationDeletedActivity,
  buildOptimizationRetriedActivity,
  buildOptimizationStartedActivity,
} from './helpers/optimization-activity.helper';
import {
  formatDuration,
  mapOptimizationHistory,
  mapOptimizationOperatorStats,
  mapOptimizationScheduleEntries,
  mapOptimizationViolations,
} from './helpers/optimization-history.helper';
import {
  buildOptimizationExportCsv,
  buildOptimizationExportFilename,
  buildOptimizationExportJson,
} from './helpers/optimization-result-export.helper';
import { resolveUisiLogoDataUri } from './helpers/optimization-logo.helper';
import {
  getOptimizationQueueStatus,
  mapActiveOptimizationJob,
} from './helpers/optimization-queue.helper';

// Redis client for real-time progress access
const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
});

type PlacementIssueLike = {
  id: string;
  optimizationId: string;
  type: string;
  severity: string;
  courseCode: string;
  courseName: string;
  className?: string | null;
  prodi?: string | null;
  classType?: string | null;
  lecturerCodes: unknown;
  roomCode?: string | null;
  day?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  reason: string;
  details?: unknown;
  createdAt: Date;
  resolvedAt?: Date | null;
  resolvedBy?: string | null;
  resolvedScheduleEntryId?: string | null;
  repair?: Record<string, unknown>;
};

type HardViolationLike = {
  constraintType: string;
  constraintName: string;
  description: string | null;
};

type ScheduleEntryForPlacementIssue = {
  id: string;
  optimizationId: string | null;
  courseId?: string;
  lecturerId?: string;
  roomId?: string;
  courseCode: string | null;
  lecturerCode: string | null;
  roomCode: string | null;
  day: unknown;
  startTime: string | null;
  endTime: string | null;
  course: {
    code: string;
    name: string;
    kelas: string;
    sks?: number;
    peserta?: number;
    shouldOnTheLab?: boolean;
    classType: unknown;
    courseClasses: Array<{
      className: string;
      prodi: { name: string } | null;
    }>;
  } | null;
};

function includesToken(description: string, token?: string | null) {
  if (!token) return false;
  return description.toLowerCase().includes(token.toLowerCase());
}

function getScheduleClassNames(entry: ScheduleEntryForPlacementIssue) {
  const courseClasses = entry.course?.courseClasses
    ?.map((courseClass) => courseClass.className)
    .filter(Boolean);
  const classNames = courseClasses?.length
    ? courseClasses
    : entry.course?.kelas
      ? [entry.course.kelas]
      : [];
  return classNames
    .flatMap((className) => className.split(',').map((part) => part.trim()))
    .filter(Boolean);
}

function getScheduleClassName(entry: ScheduleEntryForPlacementIssue) {
  const classNames = getScheduleClassNames(entry);
  return classNames.length > 0 ? classNames.join(', ') : null;
}

function getScheduleProdi(entry: ScheduleEntryForPlacementIssue) {
  const prodiNames = Array.from(
    new Set(
      entry.course?.courseClasses
        ?.map((courseClass) => courseClass.prodi?.name)
        .filter(Boolean) ?? [],
    ),
  );
  return prodiNames.length > 0 ? prodiNames.join(', ') : null;
}

function matchesViolation(
  violation: HardViolationLike,
  entry: ScheduleEntryForPlacementIssue,
  hasClassMention: boolean,
) {
  const description = violation.description ?? '';
  if (hasClassMention) {
    return getScheduleClassNames(entry).some((className) =>
      includesToken(description, className),
    );
  }
  return (
    includesToken(description, entry.courseCode) ||
    includesToken(description, entry.course?.code)
  );
}

function buildFallbackHardViolationIssues(
  optimizationId: string,
  violations: HardViolationLike[],
  scheduleEntries: ScheduleEntryForPlacementIssue[],
): PlacementIssueLike[] {
  const grouped = new Map<
    string,
    {
      entry: ScheduleEntryForPlacementIssue;
      violations: string[];
      constraints: Set<string>;
    }
  >();

  for (const violation of violations) {
    if (violation.constraintType !== 'hard') continue;
    const description = violation.description ?? '';
    const hasClassMention = scheduleEntries.some((entry) =>
      getScheduleClassNames(entry).some((className) =>
        includesToken(description, className),
      ),
    );

    for (const entry of scheduleEntries) {
      if (!matchesViolation(violation, entry, hasClassMention)) continue;

      const className = getScheduleClassName(entry) ?? '';
      const key = `${entry.courseCode ?? entry.course?.code ?? ''}::${className}::${entry.roomCode ?? ''}::${entry.day ?? ''}::${entry.startTime ?? ''}`;
      const current =
        grouped.get(key) ??
        {
          entry,
          violations: [],
          constraints: new Set<string>(),
        };
      const reason = violation.description
        ? `${violation.constraintName}: ${violation.description}`
        : violation.constraintName;
      if (!current.violations.includes(reason)) {
        current.violations.push(reason);
      }
      current.constraints.add(violation.constraintName);
      grouped.set(key, current);
    }
  }

  return Array.from(grouped.values()).map(({ entry, violations, constraints }) => {
    const courseCode = entry.courseCode ?? entry.course?.code ?? '-';
    const className = getScheduleClassName(entry);

    return {
      id: `hard-${optimizationId}-${entry.id}`,
      optimizationId,
      type: 'HARD_VIOLATION',
      severity: 'BLOCKER',
      courseCode,
      courseName: entry.course?.name ?? courseCode,
      className,
      prodi: getScheduleProdi(entry),
      classType: entry.course?.classType ? String(entry.course.classType) : null,
      lecturerCodes: entry.lecturerCode ? [entry.lecturerCode] : [],
      roomCode: entry.roomCode,
      day: entry.day ? String(entry.day) : null,
      startTime: entry.startTime,
      endTime: entry.endTime,
      reason:
        violations.length === 1
          ? violations[0]!
          : `${violations.length} hard violations terdeteksi pada kelas ini.`,
      details: {
        source: 'optimization_violations_fallback',
        constraints: Array.from(constraints),
        violations,
      },
      createdAt: new Date(),
    };
  });
}

function sortPlacementIssues(left: PlacementIssueLike, right: PlacementIssueLike) {
  return (
    left.severity.localeCompare(right.severity) ||
    left.type.localeCompare(right.type) ||
    left.courseCode.localeCompare(right.courseCode) ||
    (left.className ?? '').localeCompare(right.className ?? '') ||
    left.createdAt.getTime() - right.createdAt.getTime()
  );
}

function normalizeIssueLecturerCodes(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function normalizeClassType(value: unknown): 'pagi' | 'sore' {
  return String(value ?? '').toLowerCase() === 'sore' ? 'sore' : 'pagi';
}

function matchScheduleEntryForIssue(
  issue: PlacementIssueLike,
  scheduleEntries: ScheduleEntryForPlacementIssue[],
) {
  if (issue.resolvedScheduleEntryId) {
    const resolved = scheduleEntries.find(
      (entry) => entry.id === issue.resolvedScheduleEntryId,
    );
    if (resolved) return resolved;
  }

  return scheduleEntries.find((entry) => {
    const courseMatches =
      entry.courseCode === issue.courseCode || entry.course?.code === issue.courseCode;
    if (!courseMatches) return false;

    const issueClassName = issue.className?.trim();
    if (issueClassName) {
      const entryClassNames = getScheduleClassNames(entry);
      if (
        entryClassNames.length > 0 &&
        !entryClassNames.some((className) => issueClassName.includes(className))
      ) {
        return false;
      }
    }

    if (issue.roomCode && entry.roomCode && issue.roomCode !== entry.roomCode) {
      return false;
    }
    if (issue.day && entry.day && String(issue.day).toUpperCase() !== String(entry.day).toUpperCase()) {
      return false;
    }
    if (issue.startTime && entry.startTime && issue.startTime !== entry.startTime) {
      return false;
    }
    return true;
  });
}

async function enrichPlacementIssuesWithRepair(
  versionId: string,
  issues: PlacementIssueLike[],
) {
  if (issues.length === 0) return issues;

  const [scheduleEntries, courses, rooms] = await Promise.all([
    prisma.scheduleEntry.findMany({
      where: {
        optimizationId: issues[0]?.optimizationId,
      },
      select: {
        id: true,
        optimizationId: true,
        courseId: true,
        lecturerId: true,
        roomId: true,
        courseCode: true,
        lecturerCode: true,
        roomCode: true,
        day: true,
        startTime: true,
        endTime: true,
        course: {
          select: {
            code: true,
            name: true,
            kelas: true,
            sks: true,
            peserta: true,
            shouldOnTheLab: true,
            classType: true,
            courseClasses: {
              orderBy: { sortOrder: 'asc' },
              select: {
                className: true,
                prodi: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.course.findMany({
      where: {
        versionId,
        code: { in: Array.from(new Set(issues.map((issue) => issue.courseCode))) },
      },
      select: {
        id: true,
        code: true,
        name: true,
        kelas: true,
        sks: true,
        peserta: true,
        shouldOnTheLab: true,
        classType: true,
        lecturers: {
          orderBy: { position: 'asc' },
          select: {
            lecturer: {
              select: { id: true, code: true },
            },
          },
        },
      },
    }),
    prisma.room.findMany({
      where: { versionId },
      select: { id: true, code: true },
    }),
  ]);

  const courseByCode = new Map(courses.map((course) => [course.code, course]));
  const roomByCode = new Map(rooms.map((room) => [room.code, room]));

  return issues.map((issue) => {
    const matchedEntry = matchScheduleEntryForIssue(issue, scheduleEntries);
    const course = courseByCode.get(issue.courseCode);
    const lecturerCodes = normalizeIssueLecturerCodes(issue.lecturerCodes);
    const lecturer =
      course?.lecturers.find((assignment) =>
        lecturerCodes.includes(assignment.lecturer.code),
      )?.lecturer ?? course?.lecturers[0]?.lecturer;
    const room = issue.roomCode ? roomByCode.get(issue.roomCode) : undefined;

    if (issue.type === 'HARD_VIOLATION' && matchedEntry) {
      return {
        ...issue,
        repair: {
          mode: 'move-existing',
          draggable: true,
          scheduleEntryId: matchedEntry.id,
          courseId: matchedEntry.courseId,
          lecturerId: matchedEntry.lecturerId,
          roomId: matchedEntry.roomId,
          sks: matchedEntry.course?.sks ?? course?.sks ?? 3,
          participants: matchedEntry.course?.peserta ?? course?.peserta ?? 0,
          needsLab: matchedEntry.course?.shouldOnTheLab ?? course?.shouldOnTheLab ?? false,
        },
      };
    }

    if (issue.type === 'UNSCHEDULED' || issue.type === 'SAVE_REJECTED') {
      const disabledReason = !course
        ? 'Mata kuliah tidak ditemukan di master data.'
        : !lecturer
          ? 'Dosen belum tersedia di master data.'
          : null;

      return {
        ...issue,
        repair: {
          mode: disabledReason ? 'view-only' : 'create-draft',
          draggable: !disabledReason,
          courseId: course?.id,
          lecturerId: lecturer?.id,
          roomId: room?.id,
          sks: course?.sks ?? 3,
          participants: course?.peserta ?? 0,
          needsLab: course?.shouldOnTheLab ?? false,
          classType: normalizeClassType(course?.classType ?? issue.classType),
          disabledReason,
        },
      };
    }

    return {
      ...issue,
      repair: {
        mode: 'view-only',
        draggable: false,
        disabledReason: 'Issue ini belum didukung untuk drag repair.',
      },
    };
  });
}

function isMissingPlacementIssueTableError(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2021'
  );
}

@Injectable()
export class OptimizationService {
  private readonly logger = new Logger(OptimizationService.name);
  private readonly deletionPollIntervalMs = 250;
  private readonly deletionPollTimeoutMs = 5000;

  constructor(
    @InjectQueue('optimization') private readonly optimizationQueue: Queue,
    private readonly settingsService: SettingsService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private async resolveActiveVersionId(): Promise<string> {
    if (typeof this.settingsService.getActiveVersionId === 'function') {
      return this.settingsService.getActiveVersionId();
    }

    const generalSettings = await this.settingsService.getGeneralSettings();
    return generalSettings.activeVersionId ?? 'version-default';
  }

  private async getMasterDataSummary(versionId: string) {
    const [courses, lecturers, rooms, courseLecturers, courseRooms] =
      await Promise.all([
        prisma.course.count({ where: { versionId } }),
        prisma.lecturer.count({ where: { versionId } }),
        prisma.room.count({ where: { versionId } }),
        prisma.courseLecturer.count({ where: { course: { versionId } } }),
        prisma.courseRoom.count({ where: { course: { versionId } } }),
      ]);

    return {
      courses,
      lecturers,
      rooms,
      courseLecturers,
      courseRooms,
    };
  }

  private async assertMasterDataAvailable(versionId: string) {
    const summary = await this.getMasterDataSummary(versionId);

    if (
      summary.courses === 0 ||
      summary.lecturers === 0 ||
      summary.rooms === 0 ||
      summary.courseLecturers === 0
    ) {
      throw new ServiceUnavailableException(
        `Master data unavailable for optimization: courses=${summary.courses}, lecturers=${summary.lecturers}, rooms=${summary.rooms}, courseLecturers=${summary.courseLecturers}, courseRooms=${summary.courseRooms}`,
      );
    }
  }

  /**
   * Get all optimization results with optional filters and pagination
   */
  async findAll(filters?: OptimizationFiltersDto) {
    const versionId = await this.resolveActiveVersionId();
    const where: Prisma.OptimizationResultWhereInput = { versionId };

    if (filters?.algorithmType) {
      where.algorithmType = filters.algorithmType;
    }
    if (filters?.status) {
      where.status = filters.status;
    }
    // Pagination settings
    const page = filters?.page || 1;
    const pageSize = filters?.pageSize || 10;
    const skip = (page - 1) * pageSize;
    const take = pageSize;

    // Get total count for pagination metadata
    const totalItems = await prisma.optimizationResult.count({ where });
    const totalPages = Math.ceil(totalItems / pageSize);

    // Get paginated data
    const data = await prisma.optimizationResult.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            scheduleEntries: true,
            iterationsData: true,
          },
        },
        version: {
          select: {
            id: true,
            academicYear: true,
            semesterType: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    });

    // Return paginated response
    return {
      data,
      meta: {
        page,
        pageSize,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  /**
   * Get optimization result by ID
   */
  async findOne(id: string) {
    const result: any = await prisma.optimizationResult.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        iterationsData: {
          orderBy: { iteration: 'asc' },
        },
        operatorStats: {
          orderBy: { attempts: 'desc' },
        },
        violations: {
          orderBy: [{ constraintType: 'asc' }, { penalty: 'desc' }],
        },
        scheduleEntries: {
          include: {
            course: {
              include: {
                courseClasses: {
                  include: {
                    prodi: true,
                  },
                },
                lecturers: {
                  include: {
                    lecturer: {
                      select: {
                        id: true,
                        code: true,
                        name: true,
                      },
                    },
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
              },
            },
          },
        },
        _count: {
          select: {
            iterationsData: true,
            scheduleEntries: true,
          },
        },
        version: {
          select: {
            id: true,
            academicYear: true,
            semesterType: true,
          },
        },
      },
    } as any);

    if (!result) {
      throw new NotFoundException(
        `Optimization result with ID ${id} not found`,
      );
    }

    return result;
  }

  async getPlacementIssues(id: string) {
    const result = await prisma.optimizationResult.findUnique({
      where: { id },
      select: { id: true, versionId: true },
    });

    if (!result) {
      throw new NotFoundException(
        `Optimization result with ID ${id} not found`,
      );
    }

    let storedIssues: PlacementIssueLike[];
    try {
      storedIssues = await prisma.optimizationPlacementIssue.findMany({
        where: { optimizationId: id, resolvedAt: null },
        orderBy: [
          { severity: 'asc' },
          { type: 'asc' },
          { courseCode: 'asc' },
          { className: 'asc' },
          { createdAt: 'asc' },
        ],
      });
    } catch (error) {
      if (!isMissingPlacementIssueTableError(error)) {
        throw error;
      }
      this.logger.warn(
        'optimization_placement_issues table is missing; using hard-violation fallback only.',
      );
      storedIssues = [];
    }

    if (storedIssues.some((issue) => issue.type === 'HARD_VIOLATION')) {
      return enrichPlacementIssuesWithRepair(result.versionId, storedIssues);
    }

    const [hardViolations, scheduleEntries] = await Promise.all([
      prisma.optimizationViolation.findMany({
        where: { optimizationId: id, constraintType: 'hard' },
        select: {
          constraintType: true,
          constraintName: true,
          description: true,
        },
      }),
      prisma.scheduleEntry.findMany({
        where: { optimizationId: id },
        select: {
          id: true,
          optimizationId: true,
          courseId: true,
          lecturerId: true,
          roomId: true,
          courseCode: true,
          lecturerCode: true,
          roomCode: true,
          day: true,
          startTime: true,
          endTime: true,
          course: {
            select: {
              code: true,
              name: true,
              kelas: true,
              sks: true,
              peserta: true,
              shouldOnTheLab: true,
              classType: true,
              courseClasses: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  className: true,
                  prodi: {
                    select: { name: true },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    const fallbackHardIssues = buildFallbackHardViolationIssues(
      id,
      hardViolations,
      scheduleEntries,
    );

    if (fallbackHardIssues.length === 0) {
      return enrichPlacementIssuesWithRepair(result.versionId, storedIssues);
    }

    return enrichPlacementIssuesWithRepair(
      result.versionId,
      [...storedIssues, ...fallbackHardIssues].sort(sortPlacementIssues),
    );
  }

  /**
   * Run new optimization job
   */
  async runOptimization(userId: string, data: RunOptimizationDto) {
    const versionId = await this.resolveActiveVersionId();
    await this.assertMasterDataAvailable(versionId);

    const settings = await this.settingsService.getGeneralSettings();
    const selectedPreset = data.preset
      ? resolveOptimizationPreset(data.preset)
      : !data.parameters
        ? resolveOptimizationPreset(settings.defaultOptimizationPreset)
        : null;

    const normalizedParameters = selectedPreset
      ? normalizeOptimizationParameters(
          applyOptimizationAdvancedOverrides(
            selectedPreset,
            settings.optimizationAdvancedOverrides,
          ),
        )
      : normalizeOptimizationParameters(data.parameters);

    // Create optimization result record
    const optimizationResult = await prisma.optimizationResult.create({
      data: {
        name: data.name,
        versionId,
        algorithmType: data.algorithmType,
        parameters: normalizedParameters as unknown as Prisma.InputJsonValue,
        userId,
        status: OptimizationStatus.RUNNING,
      },
    });

    // Add job to queue
    const job = await this.optimizationQueue.add(
      'run-optimization',
      {
        optimizationId: optimizationResult.id,
        versionId,
        userId,
        algorithmType: data.algorithmType,
        parameters: normalizedParameters,
      },
      {
        jobId: optimizationResult.id,
        attempts: 1,
        removeOnComplete: false,
        removeOnFail: false,
      },
    );

    const activity = buildOptimizationStartedActivity(
      optimizationResult,
    );
    await this.activityLogService.logActivity(
      userId,
      activity.type,
      activity.description,
      activity.metadata,
    );

    return {
      optimization: optimizationResult,
      job: {
        id: job.id,
        state: await job.getState(),
      },
    };
  }

  /**
   * Builds the current optimization progress snapshot for a given optimization job.
   *
   * The returned progress is composed from multiple sources with the following
   * precedence:
   * 1. Redis progress cache for near real-time execution metrics.
   * 2. The latest persisted optimization iteration from the database.
   * 3. The optimization result record for static or terminal metadata.
   *
   * BullMQ is queried separately to derive the current runtime job state. Redis
   * read failures do not fail the request; the method logs a warning and falls
   * back to database-backed progress data.
   *
   * @param optimizationId Optimization result id and BullMQ job id.
   * @returns A normalized progress DTO containing iteration, cost, status,
   * timing, and other execution metrics.
   */
  async getProgress(optimizationId: string): Promise<OptimizationProgressDto> {
    const result = await this.findOne(optimizationId);

    // Get job from queue for state
    const job = await this.optimizationQueue.getJob(optimizationId);
    const jobState = job ? await job.getState() : 'unknown';

    let redisProgress: RedisOptimizationProgress | null = null;
    try {
      const redisData = await redisClient.get(
        `optimization:progress:${optimizationId}`,
      );
      redisProgress = parseRedisProgress(redisData);
    } catch (error) {
      this.logger.warn(
        `Failed to read progress from Redis: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    // Get latest iteration data from database (for completed jobs or fallback)
    const latestIteration = await prisma.optimizationIteration.findFirst({
      where: { optimizationId },
      orderBy: { iteration: 'desc' },
    });

    return calculateOptimizationProgress({
      result,
      latestIteration,
      redisProgress,
      jobState,
    });
  }

  /**
   * Cancel running optimization
   */
  async cancelOptimization(id: string, actor?: { userId?: string | null; actorName?: string | null }) {
    const result = await this.findOne(id);

    if (result.status !== OptimizationStatus.RUNNING) {
      return {
        message: `Optimization is already ${result.status.toLowerCase()}`,
        optimization: result,
      };
    }

    // Set cancellation flag in Redis for the worker to detect
    await redisClient.set(`optimization:cancel:${id}`, '1', 'EX', 3600);

    // Update DB status to CANCELLED immediately
    const updated = await prisma.optimizationResult.update({
      where: { id },
      data: {
        status: OptimizationStatus.CANCELLED,
        canceledAt: new Date(),
        canceledBy: actor?.userId ?? null,
      },
    });

    // Try to remove the job from queue (non-critical — may fail if locked by worker)
    try {
      const job = await this.optimizationQueue.getJob(id);
      if (job) {
        await job.remove();
      }
    } catch {
      // Job is locked by the worker — that's OK, the worker will detect the Redis cancel flag
      this.logger.warn(
        `[Cancel] Job ${id} is locked by worker, cancellation flag set in Redis`,
      );
    }

    const activity = buildOptimizationCancelledActivity(updated, actor);
    await this.activityLogService.logActivity(
      actor?.userId ?? result.userId ?? null,
      activity.type,
      activity.description,
      activity.metadata,
    );

    return {
      message: 'Optimization cancelled successfully',
      optimization: updated,
    };
  }

  /**
   * Delete optimization result
   */
  async remove(id: string, actor?: { userId?: string | null; actorName?: string | null }) {
    // Verify optimization exists (will throw NotFoundException if not)
    const existing = await this.findOne(id);

    await this.removeQueueJobForOptimization(id, existing.status, actor);

    // Delete optimization iterations (handled by cascade, but explicit for clarity)
    await prisma.optimizationIteration.deleteMany({
      where: { optimizationId: id },
    });

    // Delete optimization result
    // Schedule entries are automatically deleted via onDelete: Cascade
    const deleted = await prisma.optimizationResult.delete({ where: { id } });

    const activity = buildOptimizationDeletedActivity(existing, actor);
    await this.activityLogService.logActivity(
      actor?.userId ?? existing.userId ?? null,
      activity.type,
      activity.description,
      activity.metadata,
    );

    return deleted;
  }

  private async removeQueueJobForOptimization(
    id: string,
    status: OptimizationStatus,
    actor?: { userId?: string | null },
  ) {
    let job = await this.optimizationQueue.getJob(id);
    if (!job) {
      await this.clearOptimizationRedisKeys(id);
      return;
    }

    const state = await job.getState();
    if (state === 'active') {
      await this.requestCancellationForDeletion(id, status, actor);
      const unlocked = await this.waitForJobToLeaveActiveState(id);

      if (!unlocked) {
        throw new ConflictException(
          'Optimization is still stopping in the worker. Try deleting it again in a few seconds.',
        );
      }

      job = await this.optimizationQueue.getJob(id);
      if (!job) {
        await this.clearOptimizationRedisKeys(id);
        return;
      }
    }

    try {
      await job.remove();
      await this.clearOptimizationRedisKeys(id);
    } catch (error) {
      if (this.isBullMqLockError(error)) {
        throw new ConflictException(
          'Optimization is still locked by the worker. Try deleting it again in a few seconds.',
        );
      }

      throw error;
    }
  }

  private async requestCancellationForDeletion(
    id: string,
    status: OptimizationStatus,
    actor?: { userId?: string | null },
  ) {
    await redisClient.set(`optimization:cancel:${id}`, '1', 'EX', 3600);

    if (status !== OptimizationStatus.RUNNING) {
      return;
    }

    await prisma.optimizationResult.update({
      where: { id },
      data: {
        status: OptimizationStatus.CANCELLED,
        canceledAt: new Date(),
        canceledBy: actor?.userId ?? null,
      },
    });
  }

  private async waitForJobToLeaveActiveState(id: string) {
    const deadline = Date.now() + this.deletionPollTimeoutMs;

    while (Date.now() < deadline) {
      await this.sleep(this.deletionPollIntervalMs);

      const job = await this.optimizationQueue.getJob(id);
      if (!job) {
        return true;
      }

      const state = await job.getState();
      if (state !== 'active') {
        return true;
      }
    }

    return false;
  }

  private async clearOptimizationRedisKeys(id: string) {
    await Promise.allSettled([
      redisClient.del(`optimization:cancel:${id}`),
      redisClient.del(`optimization:progress:${id}`),
    ]);
  }

  private isBullMqLockError(error: unknown) {
    return (
      error instanceof Error &&
      error.message.includes('could not be removed because it is locked')
    );
  }

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get queue status and statistics
   */
  async getQueueStatus() {
    return getOptimizationQueueStatus(this.optimizationQueue);
  }

  /**
   * Get active jobs
   */
  async getActiveJobs() {
    const jobs = await this.optimizationQueue.getActive();
    return Promise.all(jobs.map((job) => mapActiveOptimizationJob(job)));
  }

  /**
   * Retry failed job
   */
  async retryFailed(id: string, actor?: { userId?: string | null; actorName?: string | null }) {
    const job = await this.optimizationQueue.getJob(id);
    const existing = await this.findOne(id);

    if (!job) {
      throw new NotFoundException(`Job with ID ${id} not found in queue`);
    }

    const state = await job.getState();
    if (state !== 'failed' && state !== 'completed') {
      throw new Error(`Cannot retry job with state ${state}`);
    }

    // Reset optimization result status
    await prisma.optimizationResult.update({
      where: { id },
      data: {
        status: OptimizationStatus.RUNNING,
        errorMessage: null,
      },
    });

    // Retry the job
    await job.retry();

    const activity = buildOptimizationRetriedActivity(existing, actor);
    await this.activityLogService.logActivity(
      actor?.userId ?? existing.userId ?? null,
      activity.type,
      activity.description,
      activity.metadata,
    );

    return {
      message: 'Job retry initiated',
      jobId: id,
    };
  }

  /**
   * Get optimization result with detailed history for charts
   */
  async getResultWithHistory(id: string) {
    const result = await this.findOne(id);

    const history = mapOptimizationHistory(result.iterationsData);
    const duration = result.executionTime
      ? formatDuration(result.executionTime)
      : 'N/A';

    return {
      id: result.id,
      name: result.name,
      status: result.status,
      algorithmType: result.algorithmType,
      config: result.parameters,
      operatorStats: mapOptimizationOperatorStats(result.operatorStats),
      violations: mapOptimizationViolations(result.violations),
      history,
      duration,
      scheduleEntries: mapOptimizationScheduleEntries(result.scheduleEntries),
      createdAt: result.createdAt,
    };
  }

  /**
   * Renders a completed optimization result as a PDF timetable, with grouping
   * and data shaping delegated to pure helpers before Playwright renders HTML.
   */
  async exportTimetablePdf(
    optimizationId: string,
    options: { variant?: TimetablePdfVariant; basis?: TimetablePdfBasis } = {},
  ): Promise<{
    buffer: Buffer;
    filename: string;
  }> {
    const optimization = await this.findOne(optimizationId);

    if (optimization.status !== OptimizationStatus.COMPLETED) {
      throw new ConflictException(
        `Optimization ${optimizationId} is not completed yet`,
      );
    }

    if (
      !optimization.scheduleEntries ||
      optimization.scheduleEntries.length === 0
    ) {
      throw new NotFoundException(
        `No schedule entries found for optimization ${optimizationId}`,
      );
    }

    const basis = options.basis === 'lecturer' ? 'lecturer' : 'class';
    const pageMap = buildTimetablePdfEntries(
      optimization.scheduleEntries,
      basis,
    );

    if (pageMap.size === 0) {
      throw new NotFoundException(
        `No ${basis} schedules found for optimization ${optimizationId}`,
      );
    }

    const classPages = groupTimetablePdfClasses(pageMap, basis);

    const logoDataUri = await resolveUisiLogoDataUri();
    const variant = options.variant === 'plain' ? 'plain' : 'color';
    const pdfTitle = optimization.version
      ? this.settingsService.buildPdfTitle(optimization.version)
      : (await this.settingsService.getGeneralSettings()).pdfTitle;

    const html = renderTimetablePdfHtml({
      optimizationId: optimization.id,
      optimizationName: optimization.name,
      generatedAt: new Date(),
      classes: classPages,
      logoDataUri,
      title: pdfTitle,
      subtitle: 'UISI1',
      cardMode: variant,
    });

    const browser = await chromium.launch({
      headless: true, 
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    });
    let pdfBuffer: Buffer;

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle' });
      pdfBuffer = Buffer.from(
        await page.pdf({
          format: 'A4',
          landscape: true,
          printBackground: true,
        }),
      );
    } finally {
      await browser.close();
    }

    const filename = buildTimetablePdfFilename({
      optimizationId: optimization.id,
      variant,
      basis,
    });

    return { buffer: pdfBuffer, filename };
  }

  /**
   * Export optimization results to CSV or JSON format
   */
  async exportResults(ids: string[], format: 'csv' | 'json') {
    const results = await Promise.all(
      ids.map((id) => this.getResultWithHistory(id)),
    );

    if (format === 'json') {
      return {
        data: buildOptimizationExportJson(results),
        contentType: 'application/json',
        filename: buildOptimizationExportFilename('json'),
      };
    }

    return {
      data: buildOptimizationExportCsv(results),
      contentType: 'text/csv',
      filename: buildOptimizationExportFilename('csv'),
    };
  }
}
