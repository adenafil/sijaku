import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { prisma } from '@sijaku/database';
import { ActivityType, AlgorithmType, OptimizationStatus } from '@prisma/client';
import Redis from 'ioredis';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  ApplyOptimizationDto,
  OptimizationProgressDto,
  OptimizationParamsDto,
} from './dto/optimization.dto';
import {
  renderTimetablePdfHtml,
  type TimetablePdfClassPage,
  type TimetablePdfEntry,
} from './pdf/timetable-pdf.renderer';
import { SettingsService } from '../settings/settings.service';
import { ActivityLogService } from '../common/activity-log.service';
import { algorithmToReadable } from '../common/activity-log.helpers';

// Redis client for real-time progress access
const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
});

const SLOT_TIME_RANGES = [
  { start: '07:30', end: '08:20' },
  { start: '08:20', end: '09:10' },
  { start: '09:10', end: '10:00' },
  { start: '10:00', end: '10:50' },
  { start: '10:50', end: '11:40' },
  { start: '11:40', end: '12:30' },
  { start: '12:30', end: '13:20' },
  { start: '13:20', end: '14:10' },
  { start: '14:10', end: '15:00' },
  { start: '15:00', end: '15:30' },
  { start: '15:30', end: '16:20' },
  { start: '16:20', end: '17:10' },
  { start: '17:10', end: '18:00' },
  { start: '18:00', end: '18:30' },
  { start: '18:30', end: '19:20' },
  { start: '19:20', end: '20:10' },
  { start: '20:10', end: '21:00' },
] as const;

const BREAK_WINDOWS = [
  { start: '11:40', end: '12:30' },
  { start: '15:00', end: '15:30' },
  { start: '18:00', end: '18:30' },
] as const;

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes: number): string {
  const normalized = Math.max(0, totalMinutes);
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

function slotToTime(slot: number): string {
  const slotRange = SLOT_TIME_RANGES[slot - 1];
  if (slotRange) {
    return slotRange.start;
  }
  const firstSlotMinutes = 7 * 60 + 30;
  return minutesToTime(firstSlotMinutes + (slot - 1) * 50);
}

function calculateEndTimeWithBreaks(
  startTime: string,
  duration: number,
): string {
  let remainingTeachingMinutes = duration * 50;
  let currentMinutes = timeToMinutes(startTime);

  while (remainingTeachingMinutes > 0) {
    const activeBreak = BREAK_WINDOWS.find(
      (window) =>
        currentMinutes >= timeToMinutes(window.start) &&
        currentMinutes < timeToMinutes(window.end),
    );

    if (activeBreak) {
      currentMinutes = timeToMinutes(activeBreak.end);
      continue;
    }

    const nextBreakStart = BREAK_WINDOWS.map((window) =>
      timeToMinutes(window.start),
    ).find((start) => start > currentMinutes);

    const availableWindow = nextBreakStart
      ? nextBreakStart - currentMinutes
      : remainingTeachingMinutes;

    const taughtNow = Math.min(remainingTeachingMinutes, availableWindow);
    currentMinutes += taughtNow;
    remainingTeachingMinutes -= taughtNow;
  }

  return minutesToTime(currentMinutes);
}

/**
 * Convert DayOfWeek enum to readable day name
 */
function dayToReadable(day: string): string {
  const dayMap: Record<string, string> = {
    MONDAY: 'Senin',
    TUESDAY: 'Selasa',
    WEDNESDAY: 'Rabu',
    THURSDAY: 'Kamis',
    FRIDAY: 'Jumat',
    SATURDAY: 'Sabtu',
    SUNDAY: 'Minggu',
  };
  return dayMap[day] || day;
}

function dayToEnglish(day: string): string {
  const dayMap: Record<string, string> = {
    MONDAY: 'Monday',
    TUESDAY: 'Tuesday',
    WEDNESDAY: 'Wednesday',
    THURSDAY: 'Thursday',
    FRIDAY: 'Friday',
    SATURDAY: 'Saturday',
    SUNDAY: 'Sunday',
  };

  return dayMap[day] || day;
}

function splitClassNames(className: string | null | undefined): string[] {
  if (!className) return [];

  return className
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
}

async function resolveUisiLogoDataUri(): Promise<string | null> {
  const candidatePaths = [
    resolve(process.cwd(), 'apps', 'web', 'public', 'logo_uisi.png'),
    resolve(process.cwd(), '..', 'web', 'public', 'logo_uisi.png'),
    join(process.cwd(), 'public', 'logo_uisi.png'),
  ];

  for (const filePath of candidatePaths) {
    try {
      const binary = await readFile(filePath);
      return `data:image/png;base64,${binary.toString('base64')}`;
    } catch {
      continue;
    }
  }

  return null;
}

type CanonicalOperatorSelectionMode = 'hybrid' | 'roulette-wheel';
type TimetablePdfVariant = 'color' | 'plain';
type TimetablePdfBasis = 'class' | 'lecturer';

interface NormalizedOptimizationParameters {
  initialTemperature: number;
  minTemperature: number;
  coolingRate: number;
  maxIterations: number;
  hardConstraintWeight: number;
  reheatingThreshold: number;
  reheatingFactor: number;
  maxReheats: number;
  tabuSearchEnabled: boolean;
  tabuTenure: number;
  maxTabuListSize: number;
  aspirationEnabled: boolean;
  enableIntensification: boolean;
  intensificationIterations: number;
  maxIntensificationAttempts: number;
  intensificationStagnationLimit: number;
  intensificationStartTemperatureMode: 'phase1-end' | 'initial-reset';
  intensificationStartTempMultiplier: number;
  intensificationStartTempCapRatio: number;
  intensificationUseTabu: boolean;
  intensificationTargetedOperatorNames: string[];
  intensificationTargetedSelectionRate: number;
  intensificationEarlyStopNoBestImproveIterations: number;
  intensificationBudgetFractionOfMaxIterations: number;
  operatorSelectionMode: CanonicalOperatorSelectionMode;
}

const DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES = [
  'Fix Friday Prayer Conflict',
  'Swap Friday with Non-Friday',
  'Fix Lecturer Conflict',
  'Fix Room Conflict',
  'Fix Max Daily Periods',
  'Fix Room Capacity',
] as const;

const DEFAULT_OPTIMIZATION_PARAMETERS: NormalizedOptimizationParameters = {
  initialTemperature: 100000,
  minTemperature: 0.0000001,
  coolingRate: 0.9995,
  maxIterations: 20000,
  hardConstraintWeight: 100000,
  reheatingThreshold: 500,
  reheatingFactor: 150,
  maxReheats: 10,
  tabuSearchEnabled: true,
  tabuTenure: 50,
  maxTabuListSize: 1000,
  aspirationEnabled: true,
  enableIntensification: false,
  intensificationIterations: 2000,
  maxIntensificationAttempts: 3,
  intensificationStagnationLimit: 300,
  intensificationStartTemperatureMode: 'phase1-end',
  intensificationStartTempMultiplier: 1.0,
  intensificationStartTempCapRatio: 1.0,
  intensificationUseTabu: true,
  intensificationTargetedOperatorNames: [
    ...DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  ],
  intensificationTargetedSelectionRate: 0.7,
  intensificationEarlyStopNoBestImproveIterations: 800,
  intensificationBudgetFractionOfMaxIterations: 0.25,
  operatorSelectionMode: 'hybrid',
};

function resolveNumber(
  value: unknown,
  fallback: number,
  options: { min?: number; max?: number; strictGreaterThanMin?: boolean } = {},
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }

  if (options.min !== undefined) {
    if (
      options.strictGreaterThanMin ? value <= options.min : value < options.min
    ) {
      return fallback;
    }
  }

  if (options.max !== undefined && value > options.max) {
    return fallback;
  }

  return value;
}

function resolveInteger(
  value: unknown,
  fallback: number,
  options: { min?: number; max?: number } = {},
): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return fallback;
  }

  if (options.min !== undefined && value < options.min) {
    return fallback;
  }

  if (options.max !== undefined && value > options.max) {
    return fallback;
  }

  return value;
}

function resolveBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeTargetedOperatorNames(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const sanitized = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);

  return Array.from(new Set(sanitized));
}

function normalizeOperatorSelectionMode(
  value: unknown,
): CanonicalOperatorSelectionMode {
  if (value === 'adaptive') {
    return 'hybrid';
  }

  if (value === 'random') {
    return 'roulette-wheel';
  }

  if (value === 'hybrid' || value === 'roulette-wheel') {
    return value;
  }

  return DEFAULT_OPTIMIZATION_PARAMETERS.operatorSelectionMode;
}

function normalizeOptimizationParameters(
  parameters?: OptimizationParamsDto,
): NormalizedOptimizationParameters {
  const raw = parameters ?? {};
  const targetedOperatorNames = sanitizeTargetedOperatorNames(
    raw.intensificationTargetedOperatorNames,
  );

  return {
    initialTemperature: resolveNumber(
      raw.initialTemperature,
      DEFAULT_OPTIMIZATION_PARAMETERS.initialTemperature,
      { min: 1000 },
    ),
    minTemperature: resolveNumber(
      raw.minTemperature,
      DEFAULT_OPTIMIZATION_PARAMETERS.minTemperature,
      { min: 0.0000001 },
    ),
    coolingRate: resolveNumber(
      raw.coolingRate,
      DEFAULT_OPTIMIZATION_PARAMETERS.coolingRate,
      { min: 0.9, max: 0.9999 },
    ),
    maxIterations: resolveInteger(
      raw.maxIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxIterations,
      { min: 1000, max: 1000000 },
    ),
    hardConstraintWeight: resolveNumber(
      raw.hardConstraintWeight,
      DEFAULT_OPTIMIZATION_PARAMETERS.hardConstraintWeight,
      { min: 1000 },
    ),
    reheatingThreshold: resolveInteger(
      raw.reheatingThreshold,
      DEFAULT_OPTIMIZATION_PARAMETERS.reheatingThreshold,
      { min: 100 },
    ),
    reheatingFactor: resolveNumber(
      raw.reheatingFactor,
      DEFAULT_OPTIMIZATION_PARAMETERS.reheatingFactor,
      { strictGreaterThanMin: true, min: 1 },
    ),
    maxReheats: resolveInteger(
      raw.maxReheats,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxReheats,
      { min: 1, max: 50 },
    ),
    tabuSearchEnabled: resolveBoolean(
      raw.tabuSearchEnabled,
      DEFAULT_OPTIMIZATION_PARAMETERS.tabuSearchEnabled,
    ),
    tabuTenure: resolveInteger(
      raw.tabuTenure,
      DEFAULT_OPTIMIZATION_PARAMETERS.tabuTenure,
      { min: 10 },
    ),
    maxTabuListSize: resolveInteger(
      raw.maxTabuListSize,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxTabuListSize,
      { min: 100 },
    ),
    aspirationEnabled: resolveBoolean(
      raw.aspirationEnabled,
      DEFAULT_OPTIMIZATION_PARAMETERS.aspirationEnabled,
    ),
    enableIntensification: resolveBoolean(
      raw.enableIntensification,
      DEFAULT_OPTIMIZATION_PARAMETERS.enableIntensification,
    ),
    intensificationIterations: resolveInteger(
      raw.intensificationIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationIterations,
      { min: 500 },
    ),
    maxIntensificationAttempts: resolveInteger(
      raw.maxIntensificationAttempts,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxIntensificationAttempts,
      { min: 1 },
    ),
    intensificationStagnationLimit: resolveInteger(
      raw.intensificationStagnationLimit,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationStagnationLimit,
      { min: 1 },
    ),
    intensificationStartTemperatureMode:
      raw.intensificationStartTemperatureMode === 'initial-reset'
        ? 'initial-reset'
        : 'phase1-end',
    intensificationStartTempMultiplier: resolveNumber(
      raw.intensificationStartTempMultiplier,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationStartTempMultiplier,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationStartTempCapRatio: resolveNumber(
      raw.intensificationStartTempCapRatio,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationStartTempCapRatio,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationUseTabu: resolveBoolean(
      raw.intensificationUseTabu,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationUseTabu,
    ),
    intensificationTargetedOperatorNames:
      targetedOperatorNames.length > 0
        ? targetedOperatorNames
        : [
            ...DEFAULT_OPTIMIZATION_PARAMETERS.intensificationTargetedOperatorNames,
          ],
    intensificationTargetedSelectionRate: resolveNumber(
      raw.intensificationTargetedSelectionRate,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationTargetedSelectionRate,
      { min: 0, max: 1 },
    ),
    intensificationEarlyStopNoBestImproveIterations: resolveInteger(
      raw.intensificationEarlyStopNoBestImproveIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationEarlyStopNoBestImproveIterations,
      { min: 1 },
    ),
    intensificationBudgetFractionOfMaxIterations: resolveNumber(
      raw.intensificationBudgetFractionOfMaxIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationBudgetFractionOfMaxIterations,
      { strictGreaterThanMin: true, min: 0, max: 1 },
    ),
    operatorSelectionMode: normalizeOperatorSelectionMode(
      raw.operatorSelectionMode,
    ),
  };
}

@Injectable()
export class OptimizationService {
  constructor(
    @InjectQueue('optimization') private readonly optimizationQueue: Queue,
    private readonly settingsService: SettingsService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  /**
   * Get all optimization results with optional filters and pagination
   */
  async findAll(filters?: OptimizationFiltersDto) {
    const where: any = {};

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
        parameters: normalizedParameters as any,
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

    await this.activityLogService.logActivity(
      userId,
      ActivityType.OPTIMIZATION_STARTED,
      `Optimization started: ${optimizationResult.name} (${algorithmToReadable(optimizationResult.algorithmType)})`,
      {
        entityType: 'optimization',
        entityId: optimizationResult.id,
        entityLabel: optimizationResult.name,
        action: 'start',
        details: {
          optimizationId: optimizationResult.id,
          name: optimizationResult.name,
          algorithmType: optimizationResult.algorithmType,
          clearExisting: data.clearExisting ?? true,
        },
      },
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

    // Try to get real-time progress from Redis (set by worker every 10 iterations)
    let redisProgress: any = null;
    try {
      const redisData = await redisClient.get(
        `optimization:progress:${optimizationId}`,
      );
      if (redisData) {
        redisProgress = JSON.parse(redisData);
      }
    } catch (error) {
      console.error('Failed to read progress from Redis:', error);
    }

    // Get latest iteration data from database (for completed jobs or fallback)
    const latestIteration = await prisma.optimizationIteration.findFirst({
      where: { optimizationId },
      orderBy: { iteration: 'desc' },
    });

    // Calculate progress
    const totalIterations = (result.parameters as any)?.maxIterations || 20000;

    // Use Redis progress for real-time data during execution, fallback to database
    const currentIteration =
      redisProgress?.iteration ?? latestIteration?.iteration ?? 0;
    const currentCost =
      redisProgress?.cost ?? latestIteration?.cost ?? result.initialCost ?? 0;
    const bestCost =
      redisProgress?.bestCost ?? latestIteration?.bestCost ?? undefined;
    const temperature =
      redisProgress?.temperature ?? latestIteration?.temperature ?? undefined;
    const hardViolations =
      redisProgress?.hardViolations ??
      latestIteration?.hardViolations ??
      result.hardViolations ??
      0;
    const softViolations =
      redisProgress?.softViolations ??
      latestIteration?.softViolations ??
      result.softViolations ??
      0;
    // v2.4.0: tabuHits is count of rejections, tabuSize is current list size
    const tabuHits = redisProgress?.tabuHits ?? latestIteration?.tabuHits ?? 0;
    const tabuSize =
      redisProgress?.tabuSize ??
      latestIteration?.tabuSize ??
      latestIteration?.tabuListSize ??
      0;

    const progress = Math.min((currentIteration / totalIterations) * 100, 100);

    // Calculate elapsed time
    const elapsedTime =
      result.executionTime ||
      (redisProgress?.timestamp
        ? redisProgress.timestamp - new Date(result.createdAt).getTime()
        : latestIteration
          ? new Date(latestIteration.createdAt).getTime() -
            new Date(result.createdAt).getTime()
          : Date.now() - new Date(result.createdAt).getTime());

    // Estimate time remaining
    const estimatedTimeRemaining =
      progress > 0 && progress < 100
        ? (elapsedTime / progress) * (100 - progress)
        : 0;

    // v2.4.0: Calculate additional metrics
    const bestCostValue = bestCost ? Number(bestCost) : Number(currentCost);
    const initialCostValue =
      redisProgress?.initialCost ??
      (result.initialCost
        ? Number(result.initialCost)
        : Number(currentCost) > bestCostValue
          ? Number(currentCost)
          : bestCostValue * 1.1);
    const improvementValue =
      redisProgress?.improvement ??
      (Number(initialCostValue) > 0 && bestCostValue > 0
        ? ((Number(initialCostValue) - bestCostValue) /
            Number(initialCostValue)) *
          100
        : 0);

    const terminalStatuses: OptimizationStatus[] = [
      OptimizationStatus.COMPLETED,
      OptimizationStatus.FAILED,
      OptimizationStatus.CANCELLED,
    ];

    const status = terminalStatuses.includes(result.status)
      ? result.status
      : jobState === 'completed'
        ? OptimizationStatus.COMPLETED
        : jobState === 'failed'
          ? OptimizationStatus.FAILED
          : jobState === 'waiting' || jobState === 'active'
            ? OptimizationStatus.RUNNING
            : result.status;

    return {
      iteration: currentIteration,
      totalIterations,
      cost: Number(currentCost),
      bestCost: bestCostValue,
      temperature: temperature ? Number(temperature) : undefined,
      hardViolations,
      softViolations,
      // v2.4.0: tabuHits counts rejections, tabuSize is current list size
      tabuHits,
      tabuSize,
      tabuListSize: tabuSize, // For backward compatibility
      progress,
      status,
      elapsedTime,
      estimatedTimeRemaining,
      // v2.4.0: Additional real-time metrics
      initialCost: Number(initialCostValue),
      improvement: Number(improvementValue),
      acceptedMoves:
        redisProgress?.acceptedMoves ?? result.acceptedMoves ?? undefined,
      rejectedMoves:
        redisProgress?.rejectedMoves ?? result.rejectedMoves ?? undefined,
      totalReheats: redisProgress?.totalReheats ?? result.totalReheats ?? 0,
      convergenceIteration: redisProgress?.convergenceIteration ?? undefined,
      stagnationCount: redisProgress?.stagnationCount ?? undefined,
      phase: redisProgress?.phase ?? undefined,
    };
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
      console.log(
        `[Cancel] Job ${id} is locked by worker, cancellation flag set in Redis`,
      );
    }

    await this.activityLogService.logActivity(
      actor?.userId ?? result.userId ?? null,
      ActivityType.OPTIMIZATION_CANCELLED,
      `Optimization cancelled: ${updated.name}`,
      {
        entityType: 'optimization',
        entityId: updated.id,
        entityLabel: updated.name,
        action: 'cancel',
        actorName: actor?.actorName ?? null,
        details: {
          optimizationId: updated.id,
          name: updated.name,
          algorithmType: updated.algorithmType,
        },
      },
    );

    return {
      message: 'Optimization cancelled successfully',
      optimization: updated,
    };
  }

  /**
   * Apply optimization result to schedule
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

    await this.activityLogService.logActivity(
      actor?.userId ?? result.userId ?? null,
      ActivityType.OPTIMIZATION_APPLIED,
      `Optimization applied to schedule: ${updated.name} (${scheduleEntries.length} entries)`,
      {
        entityType: 'optimization',
        entityId: updated.id,
        entityLabel: updated.name,
        action: 'apply',
        actorName: actor?.actorName ?? null,
        details: {
          optimizationId: updated.id,
          name: updated.name,
          algorithmType: updated.algorithmType,
          entriesCreated: scheduleEntries.length,
          clearExisting: data.clearExisting !== false,
          finalCost: updated.finalCost ? Number(updated.finalCost) : null,
          hardViolations: updated.hardViolations,
          softViolations: updated.softViolations,
        },
      },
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

    await this.activityLogService.logActivity(
      actor?.userId ?? existing.userId ?? null,
      ActivityType.OPTIMIZATION_DELETED,
      `Optimization deleted: ${existing.name}`,
      {
        entityType: 'optimization',
        entityId: existing.id,
        entityLabel: existing.name,
        action: 'delete',
        actorName: actor?.actorName ?? null,
        details: {
          optimizationId: existing.id,
          name: existing.name,
          algorithmType: existing.algorithmType,
        },
      },
    );

    return deleted;
  }

  /**
   * Get queue status and statistics
   */
  async getQueueStatus() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.optimizationQueue.getWaitingCount(),
      this.optimizationQueue.getActiveCount(),
      this.optimizationQueue.getCompletedCount(),
      this.optimizationQueue.getFailedCount(),
      this.optimizationQueue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed,
    };
  }

  /**
   * Get active jobs
   */
  async getActiveJobs() {
    const jobs = await this.optimizationQueue.getActive();
    return Promise.all(
      jobs.map(async (job) => ({
        id: job.id,
        name: job.name,
        data: job.data,
        progress: await job.progress,
        state: await job.getState(),
        timestamp: job.timestamp,
      })),
    );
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

    await this.activityLogService.logActivity(
      actor?.userId ?? existing.userId ?? null,
      ActivityType.OPTIMIZATION_RETRIED,
      `Optimization retried: ${existing.name}`,
      {
        entityType: 'optimization',
        entityId: existing.id,
        entityLabel: existing.name,
        action: 'retry',
        actorName: actor?.actorName ?? null,
        details: {
          optimizationId: existing.id,
          name: existing.name,
          algorithmType: existing.algorithmType,
        },
      },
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

    // Map iterations data to chart format with all v2.4.0 fields
    const history =
      result.iterationsData?.map((iteration) => ({
        iteration: iteration.iteration,
        currentCost: Number(iteration.cost),
        bestCost: iteration.bestCost
          ? Number(iteration.bestCost)
          : Number(iteration.cost),
        temperature: iteration.temperature
          ? Number(iteration.temperature)
          : undefined,
        hardViolations: iteration.hardViolations,
        softViolations: iteration.softViolations,
        // v2.4.0: tabuHits is count of rejections, tabuSize/tabuListSize is current list size
        tabuHits: iteration.tabuHits,
        tabuListSize: iteration.tabuSize || iteration.tabuListSize,
        // v2.4.0: Additional real-time metrics
        acceptedMoves: iteration.acceptedMoves,
        rejectedMoves: iteration.rejectedMoves,
        totalReheats: iteration.totalReheats,
        stagnationCount: iteration.stagnationCount,
        phase: iteration.phase,
        improvement: iteration.improvement
          ? Number(iteration.improvement)
          : undefined,
      })) || [];

    // Calculate duration from executionTime
    const duration = result.executionTime
      ? this.formatDuration(result.executionTime)
      : 'N/A';

    // v2.4.0: Metrics dihapus, frontend menghitung dari history
    return {
      id: result.id,
      name: result.name,
      status: result.status,
      algorithmType: result.algorithmType,
      config: result.parameters as any,
      // Metrics dihapus - frontend menghitung dari history
      operatorStats:
        result.operatorStats?.map((stat) => ({
          operatorName: stat.operatorName,
          attempts: stat.attempts,
          improvements: stat.improvements,
          accepted: stat.accepted,
          successRate: Number(stat.successRate),
        })) || [],
      violations: {
        hard:
          result.violations
            ?.filter((v) => v.constraintType === 'hard')
            .map((v) => ({
              constraintName: v.constraintName,
              description: v.description,
              penalty: Number(v.penalty),
            })) || [],
        soft:
          result.violations
            ?.filter((v) => v.constraintType === 'soft')
            .map((v) => ({
              constraintName: v.constraintName,
              description: v.description,
              penalty: Number(v.penalty),
            })) || [],
      },
      history,
      duration, // v2.4.0: Added duration field
      scheduleEntries:
        result.scheduleEntries?.map((entry) => {
          const startTime = slotToTime(entry.startSlot);
          const endTime = calculateEndTimeWithBreaks(startTime, entry.duration);

          return {
            id: entry.id,
            course: entry.course
              ? {
                  id: entry.course.id,
                  code: entry.course.code,
                  name: entry.course.name,
                  kelas: entry.course.kelas,
                  prodi: entry.course.prodi,
                  lecturers: entry.course.lecturers?.map(
                    (cl: {
                      lecturer: { id: string; code: string; name: string };
                    }) => ({
                      id: cl.lecturer.id,
                      code: cl.lecturer.code,
                      name: cl.lecturer.name,
                    }),
                  ),
                }
              : null,
            lecturer: entry.lecturer,
            room: entry.room,
            day: entry.day,
            startSlot: entry.startSlot,
            duration: entry.duration,
            startTime: entry.startTime,
            endTime: entry.endTime,
            isOptimized: entry.isOptimized,
            isManualEdit: entry.isManualEdit,
            timeSlot: {
              period: entry.startSlot,
              day: dayToReadable(entry.day),
              startTime: entry.startTime || startTime,
              endTime: entry.endTime || endTime,
            },
          };
        }) || [],
      createdAt: result.createdAt,
    };
  }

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
    const pageMap = new Map<string, TimetablePdfEntry[]>();

    for (const scheduleEntry of optimization.scheduleEntries) {
      const startTime =
        scheduleEntry.startTime || slotToTime(scheduleEntry.startSlot);
      const endTime =
        scheduleEntry.endTime ||
        calculateEndTimeWithBreaks(startTime, scheduleEntry.duration);
      const classNames = splitClassNames(scheduleEntry.course?.kelas);
      const effectiveClassNames =
        classNames.length > 0 ? classNames : ['UNASSIGNED'];

      const courseLecturers =
        scheduleEntry.course?.lecturers?.map((item) => item.lecturer) ?? [];

      const lecturerCodes =
        courseLecturers
          .map((lecturer) => lecturer?.code)
          .filter((code): code is string => Boolean(code)) ?? [];

      if (lecturerCodes.length === 0 && scheduleEntry.lecturer?.code) {
        lecturerCodes.push(scheduleEntry.lecturer.code);
      }

      const lecturerIdentitySet = new Set<string>();
      const lecturerNamesForGrouping: string[] = [];

      for (const lecturer of courseLecturers) {
        const id = lecturer?.id?.trim() ?? '';
        const code = lecturer?.code?.trim() ?? '';
        const name = lecturer?.name?.trim() ?? '';
        if (!id && !code && !name) continue;

        const identity = `${id}|${code}|${name}`;
        if (lecturerIdentitySet.has(identity)) continue;
        lecturerIdentitySet.add(identity);

        if (name) {
          lecturerNamesForGrouping.push(name);
        }
      }

      if (scheduleEntry.lecturer) {
        const id = scheduleEntry.lecturer.id?.trim() ?? '';
        const code = scheduleEntry.lecturer.code?.trim() ?? '';
        const name = scheduleEntry.lecturer.name?.trim() ?? '';
        const identity = `${id}|${code}|${name}`;

        if (
          (id || code || name) &&
          !lecturerIdentitySet.has(identity)
        ) {
          lecturerIdentitySet.add(identity);
          if (name) {
            lecturerNamesForGrouping.push(name);
          }
        }
      }

      const payloadBase = {
        classCodes: effectiveClassNames,
        courseCode: scheduleEntry.course?.code ?? '-',
        courseName: scheduleEntry.course?.name ?? 'Untitled Course',
        roomCode: scheduleEntry.room?.code ?? '-',
        lecturerCodes: lecturerCodes.length > 0 ? lecturerCodes : ['-'],
        day: dayToEnglish(scheduleEntry.day),
        startTime,
        endTime,
      };

      if (basis === 'lecturer') {
        const dedupedLecturerNames = Array.from(
          new Set(
            lecturerNamesForGrouping
              .map((name) => name.trim())
              .filter((name) => name.length > 0),
          ),
        );
        const effectiveLecturerNames =
          dedupedLecturerNames.length > 0
            ? dedupedLecturerNames
            : ['UNASSIGNED LECTURER'];

        for (const lecturerName of effectiveLecturerNames) {
          const normalizedLecturerName = lecturerName.trim();
          const bucket = pageMap.get(normalizedLecturerName) ?? [];

          bucket.push({
            className: normalizedLecturerName,
            ...payloadBase,
          });

          pageMap.set(normalizedLecturerName, bucket);
        }
        continue;
      }

      for (const className of effectiveClassNames) {
        const normalizedClassName = className.trim();
        const bucket = pageMap.get(normalizedClassName) ?? [];

        bucket.push({
          className: normalizedClassName,
          ...payloadBase,
        });

        pageMap.set(normalizedClassName, bucket);
      }
    }

    if (pageMap.size === 0) {
      throw new NotFoundException(
        `No ${basis} schedules found for optimization ${optimizationId}`,
      );
    }

    const dayOrder = new Map<string, number>([
      ['Monday', 1],
      ['Tuesday', 2],
      ['Wednesday', 3],
      ['Thursday', 4],
      ['Friday', 5],
      ['Saturday', 6],
    ]);

    const classPages: TimetablePdfClassPage[] = Array.from(pageMap.entries())
      .sort(([left], [right]) => left.localeCompare(right, 'id-ID'))
      .map(([className, entries]) => ({
        className:
          basis === 'lecturer' ? `Teacher ${className.trim()}` : className,
        entries: entries.sort((left, right) => {
          const leftDay = dayOrder.get(left.day) ?? Number.MAX_SAFE_INTEGER;
          const rightDay = dayOrder.get(right.day) ?? Number.MAX_SAFE_INTEGER;
          if (leftDay !== rightDay) return leftDay - rightDay;
          return left.startTime.localeCompare(right.startTime);
        }),
      }));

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

    const datePart = new Date().toISOString().split('T')[0];
    const filename =
      basis === 'lecturer'
        ? variant === 'plain'
          ? `timetable-${optimization.id}-${datePart}-lecturer-plain.pdf`
          : `timetable-${optimization.id}-${datePart}-lecturer.pdf`
        : variant === 'plain'
          ? `timetable-${optimization.id}-${datePart}-plain.pdf`
          : `timetable-${optimization.id}-${datePart}.pdf`;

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
        data: JSON.stringify(results, null, 2),
        contentType: 'application/json',
        filename: `optimization-results-${new Date().toISOString().split('T')[0]}.json`,
      };
    }

    // CSV format
    const headers = [
      'ID',
      'Name',
      'Created At',
      'Status',
      'Algorithm',
      'Final Cost',
      'Initial Cost',
      'Improvement %',
      'Hard Violations',
      'Soft Violations',
      'Total Iterations',
      'Total Reheats',
      'Accepted Moves',
      'Rejected Moves',
      'Duration',
    ];

    // v2.4.0: Calculate metrics from history
    const rows = results.map((r) => {
      const history = r.history || [];
      const firstPoint = history[0];
      const lastPoint = history[history.length - 1];

      const finalCost = lastPoint?.bestCost ?? lastPoint?.currentCost ?? 0;
      const initialCost = firstPoint?.bestCost ?? firstPoint?.currentCost ?? 0;
      const improvement =
        initialCost > 0 ? ((initialCost - finalCost) / initialCost) * 100 : 0;
      const hardViolations = lastPoint?.hardViolations ?? 0;
      const softViolations = lastPoint?.softViolations ?? 0;
      const totalIterations = lastPoint?.iteration ?? 0;
      const acceptedMoves = history.filter(
        (h: any) => h.accepted === true,
      ).length;
      const rejectedMoves = history.filter(
        (h: any) => h.accepted === false,
      ).length;
      // v2.4.0: Duration and totalReheats are not stored in DB, calculated from history if possible
      const duration = 'N/A'; // Duration not available without metrics field
      const totalReheats = 0; // Not available in history data

      return [
        r.id,
        r.name,
        r.createdAt,
        r.status,
        r.algorithmType,
        finalCost,
        initialCost,
        improvement,
        hardViolations,
        softViolations,
        totalIterations,
        totalReheats,
        acceptedMoves,
        rejectedMoves,
        duration,
      ];
    });

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');

    return {
      data: csv,
      contentType: 'text/csv',
      filename: `optimization-results-${new Date().toISOString().split('T')[0]}.csv`,
    };
  }

  /**
   * Format duration in milliseconds to HH:MM:SS
   */
  private formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    const hh = hours.toString().padStart(2, '0');
    const mm = (minutes % 60).toString().padStart(2, '0');
    const ss = (seconds % 60).toString().padStart(2, '0');

    return `${hh}:${mm}:${ss}`;
  }
}
