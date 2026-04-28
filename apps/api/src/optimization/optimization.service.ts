import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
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
  ApplyOptimizationDto,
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
  buildOptimizationAppliedActivity,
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
});

@Injectable()
export class OptimizationService {
  private readonly logger = new Logger(OptimizationService.name);

  constructor(
    @InjectQueue('optimization') private readonly optimizationQueue: Queue,
    private readonly settingsService: SettingsService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  /**
   * Get all optimization results with optional filters and pagination
   */
  async findAll(filters?: OptimizationFiltersDto) {
    const where: Prisma.OptimizationResultWhereInput = {};

    if (filters?.algorithmType) {
      where.algorithmType = filters.algorithmType;
    }
    if (filters?.status) {
      where.status = filters.status;
    }
    if (filters?.appliedToSchedule !== undefined) {
      where.appliedToSchedule = filters.appliedToSchedule;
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
    const result = await prisma.optimizationResult.findUnique({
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
                prodi: true,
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
      },
    });

    if (!result) {
      throw new NotFoundException(
        `Optimization result with ID ${id} not found`,
      );
    }

    return result;
  }

  /**
   * Run new optimization job
   */
  async runOptimization(userId: string, data: RunOptimizationDto) {
    const normalizedParameters = normalizeOptimizationParameters(
      data.parameters,
    );

    // Create optimization result record
    const optimizationResult = await prisma.optimizationResult.create({
      data: {
        name: data.name,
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
        userId,
        algorithmType: data.algorithmType,
        parameters: normalizedParameters,
        clearExisting: data.clearExisting ?? true,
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
      data.clearExisting ?? true,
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
   * Get optimization progress
   * Uses Redis for real-time data during execution, fallback to database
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
   * Copies completed optimization entries into the active schedule table while
   * preserving the existing clear-existing behavior and audit payload.
   */
  async applyToSchedule(
    id: string,
    data: ApplyOptimizationDto,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
    const result = await this.findOne(id);

    if (result.status !== OptimizationStatus.COMPLETED) {
      throw new Error(
        `Cannot apply optimization with status ${result.status}. Must be COMPLETED.`,
      );
    }

    if (data.clearExisting !== false) {
      // Clear existing optimized schedules
      await prisma.scheduleEntry.deleteMany({
        where: { isOptimized: true },
      });
    }

    // Create schedule entries from optimization result
    const scheduleEntries = result.scheduleEntries.map((entry) => ({
      courseId: entry.courseId,
      lecturerId: entry.lecturerId,
      roomId: entry.roomId,
      day: entry.day,
      startSlot: entry.startSlot,
      duration: entry.duration,
      isOptimized: true,
      isManualEdit: false,
      optimizationId: entry.optimizationId,
    }));

    // Bulk create entries
    await prisma.scheduleEntry.createMany({
      data: scheduleEntries,
      skipDuplicates: true,
    });

    // Update optimization result
    const updated = await prisma.optimizationResult.update({
      where: { id },
      data: {
        appliedToSchedule: true,
        appliedAt: new Date(),
      },
    });

    const activity = buildOptimizationAppliedActivity(updated, {
      entriesCreated: scheduleEntries.length,
      clearExisting: data.clearExisting !== false,
      actorName: actor?.actorName ?? null,
    });
    await this.activityLogService.logActivity(
      actor?.userId ?? result.userId ?? null,
      activity.type,
      activity.description,
      activity.metadata,
    );

    return {
      message: 'Optimization applied to schedule successfully',
      optimization: updated,
      entriesCreated: scheduleEntries.length,
    };
  }

  /**
   * Delete optimization result
   */
  async remove(id: string, actor?: { userId?: string | null; actorName?: string | null }) {
    // Verify optimization exists (will throw NotFoundException if not)
    const existing = await this.findOne(id);

    // Remove job from queue if exists
    const job = await this.optimizationQueue.getJob(id);
    if (job) {
      await job.remove();
    }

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
    const generalSettings = await this.settingsService.getGeneralSettings();

    const html = renderTimetablePdfHtml({
      optimizationId: optimization.id,
      optimizationName: optimization.name,
      generatedAt: new Date(),
      classes: classPages,
      logoDataUri,
      title: generalSettings.pdfTitle,
      subtitle: 'UISI1',
      cardMode: variant,
    });

    const browser = await chromium.launch({ headless: true });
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
