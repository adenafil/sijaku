import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { prisma } from '@sijaku/database';
import { AlgorithmType, OptimizationStatus, Prisma } from '@sijaku/database';
import Redis from 'ioredis';
import { chromium } from 'playwright';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  OptimizationProgressDto,
} from './dto/optimization.dto';
import { renderTimetablePdfHtml } from './pdf/timetable-pdf.renderer';
import {
  paginateTimetableSummaryClasses,
  renderTimetableSummaryMeasurementHtml,
  renderTimetableSummaryPdfHtml,
} from './pdf/timetable-summary-pdf.renderer';
import { SettingsService } from '../settings/settings.service';
import { ActivityLogService } from '../common/activity-log.service';
import { normalizeOptimizationParameters } from './helpers/optimization-parameters.helper';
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
import {
  createTimetableShareToken,
  decryptTimetableShareToken,
  encryptTimetableShareToken,
  hashTimetableShareToken,
  publicTimetableFilename,
} from './helpers/timetable-share.helper';

const MAX_PUBLIC_TIMETABLE_PDF_BYTES = 20 * 1024 * 1024;

// Redis client for real-time progress access
const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
  password: process.env.REDIS_PASSWORD || undefined,
});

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
    const effectiveAlgorithmType = normalizedParameters.tabuSearchEnabled
      ? AlgorithmType.HYBRID
      : AlgorithmType.SA;

    // Create optimization result record
    const optimizationResult = await prisma.optimizationResult.create({
      data: {
        name: data.name,
        versionId,
        algorithmType: effectiveAlgorithmType,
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
        algorithmType: effectiveAlgorithmType,
        parameters: normalizedParameters,
      },
      {
        jobId: optimizationResult.id,
        attempts: 1,
        removeOnComplete: false,
        removeOnFail: false,
      },
    );

    const activity = buildOptimizationStartedActivity({
      ...optimizationResult,
      algorithmType: effectiveAlgorithmType,
    });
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
  async cancelOptimization(
    id: string,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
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
  async remove(
    id: string,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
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
  async retryFailed(
    id: string,
    actor?: { userId?: string | null; actorName?: string | null },
  ) {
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
        failureCode: null,
        failureDetails: Prisma.DbNull,
        unplacedCount: 0,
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
      errorMessage: result.errorMessage,
      failureCode: result.failureCode,
      failureDetails: result.failureDetails,
      unplacedCount: result.unplacedCount,
      createdAt: result.createdAt,
    };
  }

  /**
   * Renders a completed optimization result as a PDF timetable, with grouping
   * and data shaping delegated to pure helpers before Playwright renders HTML.
   */
  async exportTimetablePdf(
    optimizationId: string,
    options: {
      variant?: TimetablePdfVariant;
      basis?: TimetablePdfBasis;
      publicMode?: boolean;
      showLecturerCodes?: boolean;
    } = {},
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

    const basis =
      options.basis === 'lecturer' || options.basis === 'summary'
        ? options.basis
        : 'class';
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

    const generatedAt = new Date();
    const summaryInput = {
      generatedAt,
      classes: classPages,
      logoDataUri,
      title: pdfTitle,
      subtitle: 'UISI1',
      cardMode: variant,
    } as const;

    const browser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    });
    let pdfBuffer: Buffer;

    try {
      const page = await browser.newPage();
      if (basis === 'summary') {
        await page.setContent(
          renderTimetableSummaryMeasurementHtml(summaryInput),
          { waitUntil: 'networkidle' },
        );
        const measurements = await page.evaluate(async () => {
          await document.fonts.ready;
          const printable = document.querySelector<HTMLElement>(
            '[data-summary-printable]',
          );
          const heading = document.querySelector<HTMLElement>(
            '[data-summary-heading]',
          );
          const tableHeader = document.querySelector<HTMLElement>(
            '[data-summary-table-header]',
          );
          const footer = document.querySelector<HTMLElement>(
            '[data-summary-footer]',
          );
          if (!printable || !heading || !tableHeader || !footer) {
            throw new Error('Missing summary timetable measurement element');
          }
          const rows =
            document.querySelectorAll<HTMLElement>('[data-summary-row]');
          const rowHeights: number[] = [];
          for (let index = 0; index < rows.length; index++) {
            rowHeights.push(rows[index]!.getBoundingClientRect().height);
          }
          return {
            printableHeight: printable.getBoundingClientRect().height,
            headingHeight: heading.getBoundingClientRect().height,
            tableHeaderHeight: tableHeader.getBoundingClientRect().height,
            footerHeight: footer.getBoundingClientRect().height,
            rowHeights,
          };
        });
        const summaryPages = paginateTimetableSummaryClasses(
          classPages,
          measurements,
        );
        await page.setContent(
          renderTimetableSummaryPdfHtml(summaryInput, summaryPages),
          { waitUntil: 'networkidle' },
        );
      } else {
        const html = renderTimetablePdfHtml({
          optimizationId: optimization.id,
          optimizationName: optimization.name,
          generatedAt,
          classes: classPages,
          logoDataUri,
          title: pdfTitle,
          subtitle: 'UISI1',
          cardMode: variant,
          publicMode: options.publicMode,
          showLecturerCodes: options.showLecturerCodes,
        });
        await page.setContent(html, { waitUntil: 'networkidle' });
      }
      pdfBuffer = Buffer.from(
        await page.pdf({
          format: basis === 'summary' ? 'A3' : 'A4',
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

  async createTimetableShare(
    optimizationId: string,
    createdBy: string,
    options: { basis: TimetablePdfBasis; variant: TimetablePdfVariant },
  ) {
    const existingShare = await prisma.timetableShare.findFirst({
      where: {
        optimizationId,
        basis: options.basis,
        variant: options.variant,
        revokedAt: null,
      },
      select: { id: true },
    });
    if (existingShare) {
      throw new ConflictException(
        'An active public link already exists for this PDF combination',
      );
    }

    const generatedAt = new Date();
    const pdf = await this.exportTimetablePdf(optimizationId, {
      ...options,
      publicMode: true,
      showLecturerCodes: options.basis !== 'summary',
    });

    if (pdf.buffer.byteLength > MAX_PUBLIC_TIMETABLE_PDF_BYTES) {
      throw new BadRequestException('PDF snapshot exceeds the 20 MB limit');
    }

    const token = createTimetableShareToken();
    const hash = hashTimetableShareToken(token);
    const encryptedToken = encryptTimetableShareToken(token);
    const filename = publicTimetableFilename(options.basis, generatedAt);

    const share = await prisma.timetableShare.create({
      data: {
        optimizationId,
        createdBy,
        tokenHash: hash,
        encryptedToken,
        pdf: Uint8Array.from(pdf.buffer),
        filename,
        basis: options.basis,
        variant: options.variant,
        snapshotUpdatedAt: generatedAt,
      },
      select: {
        id: true,
        basis: true,
        variant: true,
        filename: true,
        createdAt: true,
        snapshotUpdatedAt: true,
        revokedAt: true,
        accessCount: true,
        lastAccessedAt: true,
      },
    });

    return {
      ...share,
      path: `/public/timetable/${token}`,
      linkAvailable: true,
    };
  }

  async listTimetableShares(optimizationId: string) {
    await this.findOne(optimizationId);
    const shares = await prisma.timetableShare.findMany({
      where: { optimizationId },
      select: {
        id: true,
        basis: true,
        variant: true,
        filename: true,
        encryptedToken: true,
        createdAt: true,
        snapshotUpdatedAt: true,
        revokedAt: true,
        accessCount: true,
        lastAccessedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return shares.map(({ encryptedToken, ...share }) => {
      if (share.revokedAt || !encryptedToken) {
        return { ...share, linkAvailable: false };
      }

      try {
        const token = decryptTimetableShareToken(encryptedToken);
        if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
          return { ...share, linkAvailable: false };
        }
        return {
          ...share,
          path: `/public/timetable/${token}`,
          linkAvailable: true,
        };
      } catch {
        return { ...share, linkAvailable: false };
      }
    });
  }

  async updateTimetableSharePdf(optimizationId: string, shareId: string) {
    const share = await prisma.timetableShare.findFirst({
      where: { id: shareId, optimizationId, revokedAt: null },
      select: { basis: true, variant: true },
    });
    if (!share) {
      throw new NotFoundException('Active timetable share not found');
    }

    const pdf = await this.exportTimetablePdf(optimizationId, {
      basis: share.basis,
      variant: share.variant,
      publicMode: true,
      showLecturerCodes: share.basis !== 'summary',
    });
    if (pdf.buffer.byteLength > MAX_PUBLIC_TIMETABLE_PDF_BYTES) {
      throw new BadRequestException('PDF snapshot exceeds the 20 MB limit');
    }

    const snapshotUpdatedAt = new Date();
    const filename = publicTimetableFilename(share.basis, snapshotUpdatedAt);
    const result = await prisma.timetableShare.updateMany({
      where: { id: shareId, optimizationId, revokedAt: null },
      data: {
        pdf: Uint8Array.from(pdf.buffer),
        filename,
        snapshotUpdatedAt,
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('Active timetable share not found');
    }

    return { filename, snapshotUpdatedAt };
  }

  async revokeTimetableShare(optimizationId: string, shareId: string) {
    const result = await prisma.timetableShare.updateMany({
      where: { id: shareId, optimizationId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (result.count === 0) {
      throw new NotFoundException('Timetable share not found');
    }
  }

  async deleteTimetableShare(optimizationId: string, shareId: string) {
    const result = await prisma.timetableShare.deleteMany({
      where: { id: shareId, optimizationId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Timetable share not found');
    }
  }

  async getPublicTimetable(token: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw new NotFoundException('Timetable not found');
    }

    const share = await prisma.timetableShare.findUnique({
      where: { tokenHash: hashTimetableShareToken(token) },
      select: { id: true, pdf: true, filename: true, revokedAt: true },
    });

    if (!share || share.revokedAt) {
      throw new NotFoundException('Timetable not found');
    }

    const accessed = await prisma.timetableShare.updateMany({
      where: { id: share.id, revokedAt: null },
      data: { accessCount: { increment: 1 }, lastAccessedAt: new Date() },
    });

    if (accessed.count === 0) {
      throw new NotFoundException('Timetable not found');
    }

    return { buffer: Buffer.from(share.pdf), filename: share.filename };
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
