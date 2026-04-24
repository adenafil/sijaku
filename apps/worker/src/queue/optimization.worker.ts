/**
 * BullMQ Worker for Optimization Jobs
 * Processes optimization jobs from the queue
 */

console.log('[WORKER] Loading optimization.worker.ts - DEBUG VERSION');

import { Worker, Job } from 'bullmq';
import {
  SimulatedAnnealing,
  SAConfigError,
  ConstraintValidationError,
  SolveConcurrencyError,
} from 'timetable-sa';
import type { SAConfig, Constraint, MoveGenerator, ProgressStats, SolverDiagnostics } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../types/index.js';
import { generateInitialSolution } from '../utils/initial-solution.js';
import { calculateEndTime } from '../utils/time.js';
import {
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  MaxDailyPeriods,
  ClassTypeTime,
  SaturdayRestriction,
  FridayTimeRestriction,
  NoFridayPrayConflict,
  PrayerTimeStart,
  ExclusiveRoom,
} from '../constraints/hard/index.js';
import {
  Compactness,
  EveningClassPriority,
  OverflowPenalty,
  PrayerTimeOverlap,
  PreferredRoom,
  PreferredTime,
  clearPreferredTimeCache,
  getPreferredTimeCacheStats,
  ResearchDay,
  TransitTime,
  ClassDailyCourseLoadPreference,
} from '../constraints/soft/index.js';
import {
  ChangeTimeSlot,
  ChangeRoom,
  SwapClasses,
  ChangeTimeSlotAndRoom,
  FixLecturerConflict,
  FixRoomConflict,
  FixMaxDailyPeriods,
  FixRoomCapacity,
} from '../moves/index.js';
import {
  logActivity,
  saveOptimizationIteration,
  updateOptimizationResult,
  saveScheduleEntries,
  getOptimizationData,
  getOptimizationResult,
  saveOperatorStats,
  saveViolations,
} from '../database/index.js';
import { ActivityType, OptimizationStatus } from '@prisma/client';
import {
  createIterationBatchWriter,
  bulkInsertIterations,
  MemoryProfiler,
  PerformanceCollector,
  type IterationData,
} from '../utils/performance/index.js';
import { clearAllCaches, getCacheStats } from '../utils/cache.js';
import Redis from 'ioredis';
import { readdirSync, unlinkSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateOptimizationProgress } from './optimization-progress';

// Redis connection
const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
};

// Redis client for real-time progress tracking
const redisClient = new Redis(connection);

const SUPPORTED_PROGRESS_PHASES = new Set<ProgressStats['phase']>([
  'initial',
  'phase1',
  'phase15',
  'phase2',
]);

const DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES: string[] = [
  'Fix Lecturer Conflict',
  'Fix Room Conflict',
  'Fix Max Daily Periods',
  'Fix Room Capacity',
];

const DEFAULT_SOLVER_PARAMETERS = {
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
  intensificationStartTemperatureMode: 'phase1-end' as const,
  intensificationStartTempMultiplier: 1.0,
  intensificationStartTempCapRatio: 1.0,
  intensificationUseTabu: true,
  intensificationTargetedOperatorNames: [
    ...DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  ],
  intensificationTargetedSelectionRate: 0.7,
  intensificationEarlyStopNoBestImproveIterations: 800,
  intensificationBudgetFractionOfMaxIterations: 0.25,
  operatorSelectionMode: 'hybrid' as const,
};

type SolverOperatorSelectionMode = 'hybrid' | 'roulette-wheel';

class OptimizationCancelledError extends Error {
  constructor(public optimizationId: string) {
    super(`Optimization ${optimizationId} cancelled`);
    this.name = 'OptimizationCancelledError';
  }
}

interface SolverParameterInput {
  initialTemperature?: unknown;
  minTemperature?: unknown;
  coolingRate?: unknown;
  maxIterations?: unknown;
  hardConstraintWeight?: unknown;
  reheatingThreshold?: unknown;
  reheatingFactor?: unknown;
  maxReheats?: unknown;
  tabuSearchEnabled?: unknown;
  tabuTenure?: unknown;
  maxTabuListSize?: unknown;
  aspirationEnabled?: unknown;
  enableIntensification?: unknown;
  intensificationIterations?: unknown;
  maxIntensificationAttempts?: unknown;
  intensificationStagnationLimit?: unknown;
  intensificationStartTemperatureMode?: unknown;
  intensificationStartTempMultiplier?: unknown;
  intensificationStartTempCapRatio?: unknown;
  intensificationUseTabu?: unknown;
  intensificationTargetedOperatorNames?: unknown;
  intensificationTargetedSelectionRate?: unknown;
  intensificationEarlyStopNoBestImproveIterations?: unknown;
  intensificationBudgetFractionOfMaxIterations?: unknown;
  operatorSelectionMode?: unknown;
}

interface ResolvedSolverParameters {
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
  operatorSelectionMode: SolverOperatorSelectionMode;
}

type SALogOutput = 'console' | 'file' | 'both';
type SALogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

interface ResolvedSALogging {
  output: SALogOutput;
  level: SALogLevel;
  filePath: string;
  directory: string;
  retentionDays: number;
}

const WORKER_ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_SA_LOG_DIR = resolve(WORKER_ROOT_DIR, 'logs', 'timetable-sa');
const DEFAULT_SA_LOG_RETENTION_DAYS = 14;
const JAKARTA_TIMEZONE = 'Asia/Jakarta';

function getJakartaDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  const day = parts.find((part) => part.type === 'day')?.value ?? '01';

  return `${year}-${month}-${day}`;
}

function resolveNumber(
  value: unknown,
  fallback: number,
  options: { min?: number; max?: number; strictGreaterThanMin?: boolean } = {},
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }

  if (options.min !== undefined) {
    if (options.strictGreaterThanMin ? value <= options.min : value < options.min) {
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
    .map((name) => (typeof name === 'string' ? name.trim() : ''))
    .filter((name) => name.length > 0);

  return Array.from(new Set(sanitized));
}

function resolveOperatorSelectionMode(value: unknown): SolverOperatorSelectionMode {
  if (value === 'adaptive') {
    return 'hybrid';
  }

  if (value === 'random') {
    return 'roulette-wheel';
  }

  if (value === 'hybrid' || value === 'roulette-wheel') {
    return value;
  }

  return DEFAULT_SOLVER_PARAMETERS.operatorSelectionMode;
}

function resolveSolverParameters(parameters: unknown): ResolvedSolverParameters {
  const raw = (parameters ?? {}) as SolverParameterInput;
  const targetedOperatorNames = sanitizeTargetedOperatorNames(
    raw.intensificationTargetedOperatorNames,
  );

  return {
    initialTemperature: resolveNumber(
      raw.initialTemperature,
      DEFAULT_SOLVER_PARAMETERS.initialTemperature,
      { strictGreaterThanMin: true, min: 0 },
    ),
    minTemperature: resolveNumber(
      raw.minTemperature,
      DEFAULT_SOLVER_PARAMETERS.minTemperature,
      { strictGreaterThanMin: true, min: 0 },
    ),
    coolingRate: resolveNumber(
      raw.coolingRate,
      DEFAULT_SOLVER_PARAMETERS.coolingRate,
      { strictGreaterThanMin: true, min: 0, max: 0.999999 },
    ),
    maxIterations: resolveInteger(
      raw.maxIterations,
      DEFAULT_SOLVER_PARAMETERS.maxIterations,
      { min: 1 },
    ),
    hardConstraintWeight: resolveNumber(
      raw.hardConstraintWeight,
      DEFAULT_SOLVER_PARAMETERS.hardConstraintWeight,
      { strictGreaterThanMin: true, min: 0 },
    ),
    reheatingThreshold: resolveInteger(
      raw.reheatingThreshold,
      DEFAULT_SOLVER_PARAMETERS.reheatingThreshold,
      { min: 1 },
    ),
    reheatingFactor: resolveNumber(
      raw.reheatingFactor,
      DEFAULT_SOLVER_PARAMETERS.reheatingFactor,
      { strictGreaterThanMin: true, min: 1 },
    ),
    maxReheats: resolveInteger(
      raw.maxReheats,
      DEFAULT_SOLVER_PARAMETERS.maxReheats,
      { min: 0 },
    ),
    tabuSearchEnabled: resolveBoolean(
      raw.tabuSearchEnabled,
      DEFAULT_SOLVER_PARAMETERS.tabuSearchEnabled,
    ),
    tabuTenure: resolveInteger(
      raw.tabuTenure,
      DEFAULT_SOLVER_PARAMETERS.tabuTenure,
      { min: 1 },
    ),
    maxTabuListSize: resolveInteger(
      raw.maxTabuListSize,
      DEFAULT_SOLVER_PARAMETERS.maxTabuListSize,
      { min: 1 },
    ),
    aspirationEnabled: resolveBoolean(
      raw.aspirationEnabled,
      DEFAULT_SOLVER_PARAMETERS.aspirationEnabled,
    ),
    enableIntensification: resolveBoolean(
      raw.enableIntensification,
      DEFAULT_SOLVER_PARAMETERS.enableIntensification,
    ),
    intensificationIterations: resolveInteger(
      raw.intensificationIterations,
      DEFAULT_SOLVER_PARAMETERS.intensificationIterations,
      { min: 1 },
    ),
    maxIntensificationAttempts: resolveInteger(
      raw.maxIntensificationAttempts,
      DEFAULT_SOLVER_PARAMETERS.maxIntensificationAttempts,
      { min: 1 },
    ),
    intensificationStagnationLimit: resolveInteger(
      raw.intensificationStagnationLimit,
      DEFAULT_SOLVER_PARAMETERS.intensificationStagnationLimit,
      { min: 1 },
    ),
    intensificationStartTemperatureMode:
      raw.intensificationStartTemperatureMode === 'initial-reset'
        ? 'initial-reset'
        : DEFAULT_SOLVER_PARAMETERS.intensificationStartTemperatureMode,
    intensificationStartTempMultiplier: resolveNumber(
      raw.intensificationStartTempMultiplier,
      DEFAULT_SOLVER_PARAMETERS.intensificationStartTempMultiplier,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationStartTempCapRatio: resolveNumber(
      raw.intensificationStartTempCapRatio,
      DEFAULT_SOLVER_PARAMETERS.intensificationStartTempCapRatio,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationUseTabu: resolveBoolean(
      raw.intensificationUseTabu,
      DEFAULT_SOLVER_PARAMETERS.intensificationUseTabu,
    ),
    intensificationTargetedOperatorNames:
      targetedOperatorNames.length > 0
        ? targetedOperatorNames
        : [...DEFAULT_SOLVER_PARAMETERS.intensificationTargetedOperatorNames],
    intensificationTargetedSelectionRate: resolveNumber(
      raw.intensificationTargetedSelectionRate,
      DEFAULT_SOLVER_PARAMETERS.intensificationTargetedSelectionRate,
      { min: 0, max: 1 },
    ),
    intensificationEarlyStopNoBestImproveIterations: resolveInteger(
      raw.intensificationEarlyStopNoBestImproveIterations,
      DEFAULT_SOLVER_PARAMETERS.intensificationEarlyStopNoBestImproveIterations,
      { min: 1 },
    ),
    intensificationBudgetFractionOfMaxIterations: resolveNumber(
      raw.intensificationBudgetFractionOfMaxIterations,
      DEFAULT_SOLVER_PARAMETERS.intensificationBudgetFractionOfMaxIterations,
      { strictGreaterThanMin: true, min: 0, max: 1 },
    ),
    operatorSelectionMode: resolveOperatorSelectionMode(raw.operatorSelectionMode),
  };
}

function resolveSALoggingConfig(date: Date = new Date()): ResolvedSALogging {
  const output =
    process.env.SA_LOG_OUTPUT === 'file' ||
    process.env.SA_LOG_OUTPUT === 'both' ||
    process.env.SA_LOG_OUTPUT === 'console'
      ? process.env.SA_LOG_OUTPUT
      : 'both';

  const level =
    process.env.SA_LOG_LEVEL === 'debug' ||
    process.env.SA_LOG_LEVEL === 'info' ||
    process.env.SA_LOG_LEVEL === 'warn' ||
    process.env.SA_LOG_LEVEL === 'error' ||
    process.env.SA_LOG_LEVEL === 'none'
      ? process.env.SA_LOG_LEVEL
      : 'info';

  const configuredLogDir = process.env.SA_LOG_DIR?.trim();
  const directory = configuredLogDir
    ? isAbsolute(configuredLogDir)
      ? configuredLogDir
      : resolve(WORKER_ROOT_DIR, configuredLogDir)
    : DEFAULT_SA_LOG_DIR;

  const retentionDaysRaw = Number(process.env.SA_LOG_RETENTION_DAYS ?? DEFAULT_SA_LOG_RETENTION_DAYS);
  const retentionDays =
    Number.isInteger(retentionDaysRaw) && retentionDaysRaw >= 0
      ? retentionDaysRaw
      : DEFAULT_SA_LOG_RETENTION_DAYS;

  return {
    output: output as SALogOutput,
    level: level as SALogLevel,
    directory,
    retentionDays,
    filePath: join(directory, `worker-${getJakartaDateString(date)}.log`),
  };
}

function ymdToDaySerial(ymd: string): number | null {
  const match = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

function cleanupOldSALogFiles(logDir: string, retentionDays: number): void {
  try {
    const todaySerial = ymdToDaySerial(getJakartaDateString());
    if (todaySerial === null) {
      return;
    }

    const files = readdirSync(logDir, { withFileTypes: true });
    for (const file of files) {
      if (!file.isFile()) {
        continue;
      }

      const match = file.name.match(/^worker-(\d{4}-\d{2}-\d{2})\.log$/);
      if (!match) {
        continue;
      }

      const fileSerial = ymdToDaySerial(match[1]!);
      if (fileSerial === null) {
        continue;
      }

      const ageDays = todaySerial - fileSerial;
      if (ageDays > retentionDays) {
        const absolutePath = join(logDir, file.name);
        unlinkSync(absolutePath);
        console.log(`🧹 Removed old SA log file: ${absolutePath}`);
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return;
    }
    console.warn('⚠️ Failed to cleanup old SA log files:', error);
  }
}

function normalizeProgressPhase(phase: string | undefined): ProgressStats['phase'] {
  if (phase && SUPPORTED_PROGRESS_PHASES.has(phase as ProgressStats['phase'])) {
    return phase as ProgressStats['phase'];
  }
  return 'initial';
}

function mapOptimizationErrorMessage(error: unknown): string {
  if (error instanceof SAConfigError) {
    return `Invalid Simulated Annealing config: ${error.message}`;
  }
  if (error instanceof ConstraintValidationError) {
    return `Constraint evaluation returned invalid score: ${error.message}`;
  }
  if (error instanceof SolveConcurrencyError) {
    return `Solver concurrency misuse detected: ${error.message}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unknown error';
}

function summarizeDiagnostics(diagnostics: SolverDiagnostics | undefined, intensificationEnabled: boolean) {
  if (!diagnostics) {
    console.log('📊 Solver diagnostics not available in solution payload.');
    return;
  }

  const stopReason = diagnostics.intensification.triggered
    ? diagnostics.intensification.phase15EndedByEarlyStop
      ? 'early-stop-no-best-improve'
      : diagnostics.intensification.phase15EndedByBudget
        ? 'budget-exhausted'
        : diagnostics.feasibility.bestHardViolationsAfterPhase15 === 0
          ? 'all-hard-violations-eliminated'
          : 'attempts-completed'
    : 'not-triggered';

  console.log('\n📊 Solver diagnostics summary:');
  console.log('   Phase timings:', diagnostics.phaseTimings);
  console.log('   Feasibility milestones:', diagnostics.feasibility);
  console.log('   Intensification enabled in config:', intensificationEnabled);
  console.log('   Intensification budget:', {
    limitIterations: diagnostics.intensification.phase15BudgetLimitIterations,
    usedIterations: diagnostics.intensification.phase15BudgetUsedIterations,
  });
  console.log('   Intensification stop reason:', stopReason);
}

function buildConstraints(): Constraint<TimetableState>[] {
  return [
    // Hard constraints
    new NoLecturerConflict(),
    new NoRoomConflict(),
    new RoomCapacity(),
    new NoProdiConflict(),
    new MaxDailyPeriods(),
    new ClassTypeTime(),
    new SaturdayRestriction(),
    new FridayTimeRestriction(),
    new NoFridayPrayConflict(),
    new PrayerTimeStart(),
    new ExclusiveRoom(),

    // Soft constraints
    new PreferredTime(10),
    new PreferredRoom(10),
    new TransitTime(5),
    new Compactness(15),
    new PrayerTimeOverlap(20),
    new EveningClassPriority(20),
    new ResearchDay(10),
    new OverflowPenalty(1),
    new ClassDailyCourseLoadPreference(35),
  ];
}

/**
 * Save real-time progress to Redis for instant access
 */
async function saveProgressToRedis(
  optimizationId: string,
  progress: {
    iteration: number;
    cost: number;
    bestCost: number;
    temperature: number;
    hardViolations: number;
    softViolations: number;
    tabuHits: number;
    tabuSize: number;
    // v2.4.0: Additional real-time metrics
    initialCost?: number;
    improvement?: number;
    acceptedMoves?: number;
    rejectedMoves?: number;
    totalReheats?: number;
    convergenceIteration?: number;
    stagnationCount?: number;
    phase?: ProgressStats['phase'];
    timestamp: number;
  }
) {
  try {
    await redisClient.setex(
      `optimization:progress:${optimizationId}`,
      3600, // 1 hour TTL
      JSON.stringify(progress)
    );
    if (progress.iteration % 100 === 0 || progress.iteration === 1) {
      console.log(`💾 Saved progress to Redis: ${optimizationId} - Iteration ${progress.iteration}`);
    }
  } catch (error) {
    console.error('Failed to save progress to Redis:', error);
  }
}

/**
 * Progress callback function for Simulated Annealing
 * Uses batch writer to accumulate iterations and write in batches
 */
async function onProgress(
  job: Job,
  batchWriter: ReturnType<typeof createIterationBatchWriter> | null,
  maxIterations: number,
  iteration: number,
  cost: number,
  temperature: number,
  hardViolations: number,
  softViolations: number,
  tabuHits: number,
  performanceCollector: PerformanceCollector | null = null,
  bestCost?: number
) {
  console.log(`[onProgress] Called with iteration: ${iteration}, cost: ${cost.toFixed(2)}`);
  const progress = calculateOptimizationProgress(iteration, maxIterations);
  const startTime = Date.now();

  // Update job progress with proper data structure
  await job.updateProgress({
    optimizationId: job.id,
    iteration,
    currentCost: cost,
    bestCost: bestCost ?? cost,
    temperature,
    hardViolations,
    softViolations,
    tabuHits,
    progress,
  });

  // Add to batch writer (accumulates and flushes automatically)
  if (batchWriter) {
    batchWriter.add({
      optimizationId: job.id!,
      iteration,
      cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
    });
  }

  // Record performance metrics
  if (performanceCollector) {
    performanceCollector.recordIteration(Date.now() - startTime);
  }

  // Save to Redis for real-time access (every 10 iterations to reduce load)
  console.log(`[DEBUG] Checking iteration ${iteration}, should save: ${iteration % 10 === 0 || iteration === 1}`);
  if (iteration % 10 === 0 || iteration === 1) {
    console.log(`[DEBUG] Saving to Redis for iteration ${iteration}`);
    await saveProgressToRedis(job.id!, {
      iteration,
      cost,
      bestCost: bestCost ?? cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
      tabuSize: 0, // v2.4.0: Added tabuSize, default to 0 for legacy calls
      timestamp: Date.now(),
    });
  }
}

/**
 * Transform courses data from database to Excel format for optimization
 */
function transformCoursesData(courses: any[]) {
  console.log(`   📝 Transforming ${courses.length} courses...`);
  if (courses.length > 0) {
    console.log(`   📋 Sample course from DB:`, {
      id: courses[0].id,
      code: courses[0].code,
      name: courses[0].name,
      prodi: courses[0].prodi?.name,
      lecturersCount: courses[0].lecturers?.length,
    });
  }
  
  return courses.map((course) => {
    // Map lecturers to Excel format fields
    const lecturers = course.lecturers || [];
    const primaryLecturers = lecturers.filter((l: any) => 
      l.lecturerType === 'PRIMARY_1' || l.lecturerType === 'PRIMARY_2'
    );
    const externalLecturers = lecturers.filter((l: any) => 
      l.lecturerType === 'EXTERNAL_1' || l.lecturerType === 'EXTERNAL_2'
    );

    return {
      Prodi: (course.prodi?.name || 'Unknown').toUpperCase(),
      Kelas: course.kelas || 'A',
      Kode_Matakuliah: course.code,
      Mata_Kuliah: course.name,
      SKS: course.sks,
      Jenis: course.jenis,
      Peserta: course.peserta,
      Kode_Dosen1: primaryLecturers[0]?.lecturer?.code || '',
      Kode_Dosen2: primaryLecturers[1]?.lecturer?.code || '',
      Kode_Dosen_Prodi_Lain1: externalLecturers[0]?.lecturer?.code || '',
      Kode_Dosen_Prodi_Lain2: externalLecturers[1]?.lecturer?.code || '',
      Class_Type: course.classType?.toLowerCase() || 'pagi',
      should_on_the_lab: course.shouldOnTheLab ? 'yes' : 'no',
      rooms:
        [...(course.rooms ?? [])]
          .sort((a: any, b: any) => (a?.priority ?? 999) - (b?.priority ?? 999))
          .map((assignment: any) => assignment.room?.code)
          .filter(Boolean)
          .join(', ') || '',
      // Keep original data for reference
      _id: course.id,
      _prodiId: course.prodiId,
    };
  });
}

/**
 * Transform rooms data from database to Excel format for optimization
 */
function transformRoomsData(rooms: any[]) {
  return rooms.map((room) => ({
    Code: room.code,
    Name: room.name,
    Type: room.type === 'LAB_MULTIMEDIA' ? 'Lab Multimedia' : 'theory',
    Capacity: room.capacity,
    _id: room.id,
    _isActive: room.isActive,
  }));
}

const SLOT_TIME_RANGES = [
  { start: '07.30', end: '08.20' },
  { start: '08.20', end: '09.10' },
  { start: '09.10', end: '10.00' },
  { start: '10.00', end: '10.50' },
  { start: '10.50', end: '11.40' },
  { start: '11.40', end: '12.30' },
  { start: '12.30', end: '13.20' },
  { start: '13.20', end: '14.10' },
  { start: '14.10', end: '15.00' },
  { start: '15.00', end: '15.30' },
  { start: '15.30', end: '16.20' },
  { start: '16.20', end: '17.00' },
  { start: '17.10', end: '18.00' },
  { start: '18.00', end: '18.30' },
  { start: '18.30', end: '19.20' },
  { start: '19.20', end: '20.10' },
  { start: '20.10', end: '21.00' },
] as const;

function slotToStartTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.start ?? SLOT_TIME_RANGES[0].start;
}

function slotToEndTimeLabel(slot: number) {
  return SLOT_TIME_RANGES[slot - 1]?.end ?? SLOT_TIME_RANGES[0].end;
}

/**
 * Transform lecturers data from database to Excel format for optimization
 */
function transformLecturersData(lecturers: any[]) {
  return lecturers.map((lecturer) => {
    // Format preferred times (DB now uses English day names like MONDAY)
    const preferredTimes = lecturer.preferredTimes || [];
    const preferredTimeStr = preferredTimes
      .map((pt: any) => {
        // Convert MONDAY → Monday, etc.
        const dayName = pt.day.charAt(0) + pt.day.slice(1).toLowerCase();
        return `${slotToStartTimeLabel(pt.startSlot)} - ${slotToEndTimeLabel(pt.endSlot)} ${dayName}`;
      })
      .join(', ');

    // Get research days
    const researchDays = lecturer.researchDays || [];
    const researchDayStr = researchDays.map((rd: any) => rd.day.charAt(0) + rd.day.slice(1).toLowerCase()).join(', ');

    return {
      'Prodi Code': lecturer.prodi?.code || 'UNK',
      Code: lecturer.code,
      Name: lecturer.name,
      Prefered_Time: preferredTimeStr,
      Research_Day: researchDayStr,
      Transit_Time: lecturer.transitTime || 0,
      Max_Daily_Periods: lecturer.maxDailyPeriods || 8,
      Prefered_Room: lecturer.preferredRoom || '',
      _id: lecturer.id,
      _prodiId: lecturer.prodiId,
    };
  });
}

/**
 * Process optimization job
 */
async function processOptimizationJob(job: Job) {
  const {
    optimizationId,
    algorithmType,
    parameters,
    clearExisting,
  } = job.data;

  console.log(`🚀 Starting optimization job ${job.id} (Algorithm: ${algorithmType})`);
  const startTime = Date.now();
  const resolvedParameters = resolveSolverParameters(parameters);
  const resolvedSALogging = resolveSALoggingConfig();

  console.log('🧩 Resolved SA config (job payload + defaults):', {
    ...resolvedParameters,
    onProgressMode: 'await',
    logging: {
      output: resolvedSALogging.output,
      level: resolvedSALogging.level,
      filePath: resolvedSALogging.filePath,
    },
  });

  // Initialize performance monitoring
  const memoryProfiler = new MemoryProfiler({ maxSnapshots: 100 });
  const performanceCollector = new PerformanceCollector();
  performanceCollector.start();

  // Setup lock extension timer to prevent job stalling
  // BullMQ requires periodic lock extension for long-running jobs
  const lockExtensionInterval = setInterval(async () => {
    try {
      await (job as any).extendLock(600000); // Extend lock by 10 minutes
      console.log(`🔒 Extended job lock for ${job.id}`);
    } catch (error) {
      console.error(`❌ Failed to extend lock for job ${job.id}:`, error);
    }
  }, 30000); // Extend every 30 seconds

  // Initialize batch writer for database writes (batch of 100)
  const batchWriter = createIterationBatchWriter(
    optimizationId,
    async (iterations) => {
      // Get Prisma client and perform bulk insert
      const { getPrisma } = await import('../database/index.js');
      const prisma = await getPrisma();
      await bulkInsertIterations(prisma, optimizationId, iterations);
      console.log(`💾 Bulk inserted ${iterations.length} iterations`);
    },
    100 // Batch size
  );

  let cleanupComplete = false;
  let optimization: Awaited<ReturnType<typeof getOptimizationResult>> | null = null;

  async function cleanupWorkerResources(reason: 'completed' | 'failed' | 'cancelled' | 'finally') {
    if (cleanupComplete) return;
    cleanupComplete = true;

    clearInterval(lockExtensionInterval);

    try {
      await batchWriter.destroy();
    } catch (error) {
      console.error('Error destroying batch writer:', error);
    }

    memoryProfiler.destroy();
    performanceCollector.destroy();
    clearAllCaches();
    clearPreferredTimeCache();

    console.log('Worker resource cleanup complete', {
      reason,
      cacheStats: getCacheStats(),
      preferredTimeCache: getPreferredTimeCacheStats(),
    });
  }

  try {
    optimization = await getOptimizationResult(optimizationId);
    if (!optimization) {
      throw new Error(`Optimization result ${optimizationId} not found`);
    }

    // Get optimization data from database
    console.log('📂 Loading optimization data from database...');
    const data = await getOptimizationData();
    
    // Log initial memory state
    console.log(memoryProfiler.getFormattedStats());
    console.log('Worker Runtime Stats:', {
      batchWriter: batchWriter.getStats(),
      caches: getCacheStats(),
      preferredTimeCache: getPreferredTimeCacheStats(),
    });

    // Transform data
    const optimizationData = {
      classes: transformCoursesData(data.courses),
      lecturers: transformLecturersData(data.lecturers),
      rooms: transformRoomsData(data.rooms),
    };    

    console.log(`✅ Data loaded: ${optimizationData.classes.length} courses, ${optimizationData.lecturers.length} lecturers, ${optimizationData.rooms.length} rooms`);

    // Generate initial solution with randomized seed (different starting point each run)
    console.log('\n🏗️  Generating initial timetable...');
    const initialSolutionSeed = Math.floor(Math.random() * 2_147_483_647);
    console.log(`🎲 Initial solution seed: ${initialSolutionSeed}`);
    const initialState = generateInitialSolution(optimizationData, {
      randomize: true,
      seed: initialSolutionSeed,
    });

    // Define move generators
    const moveGenerators: MoveGenerator<TimetableState>[] = [
      new FixLecturerConflict(),
      new FixRoomConflict(),
      new FixMaxDailyPeriods(),
      new FixRoomCapacity(),
      new ChangeTimeSlotAndRoom(),
      new ChangeTimeSlot(),
      new ChangeRoom(),
      new SwapClasses(),
    ];

    // Cancellation signal — resolved from inside onProgress when cancel flag is detected
    let signalCancelled: (() => void) | null = null;
    const cancelledPromise = new Promise<'cancelled'>((resolve) => {
      signalCancelled = () => resolve('cancelled');
    });

    // Store latest stats for final update (v2.4.0)
    let latestStats: {
      initialCost: number;
      improvement: number;
      acceptedMoves: number;
      rejectedMoves: number;
      reheatingCount: number;
      bestCostIteration: number;
    } | null = null;

    // Configure SA
    const config: SAConfig<TimetableState> = {
      initialTemperature: resolvedParameters.initialTemperature,
      minTemperature: resolvedParameters.minTemperature,
      coolingRate: resolvedParameters.coolingRate,
      maxIterations: resolvedParameters.maxIterations,
      hardConstraintWeight: resolvedParameters.hardConstraintWeight,
      reheatingThreshold: resolvedParameters.reheatingThreshold,
      reheatingFactor: resolvedParameters.reheatingFactor,
      maxReheats: resolvedParameters.maxReheats,
      tabuSearchEnabled: resolvedParameters.tabuSearchEnabled,
      tabuTenure: resolvedParameters.tabuTenure,
      maxTabuListSize: resolvedParameters.maxTabuListSize,
      aspirationEnabled: resolvedParameters.aspirationEnabled,
      enableIntensification: resolvedParameters.enableIntensification,
      intensificationIterations: resolvedParameters.intensificationIterations,
      maxIntensificationAttempts: resolvedParameters.maxIntensificationAttempts,
      intensificationStagnationLimit: resolvedParameters.intensificationStagnationLimit,
      intensificationStartTemperatureMode: resolvedParameters.intensificationStartTemperatureMode,
      intensificationStartTempMultiplier: resolvedParameters.intensificationStartTempMultiplier,
      intensificationStartTempCapRatio: resolvedParameters.intensificationStartTempCapRatio,
      intensificationUseTabu: resolvedParameters.intensificationUseTabu,
      intensificationTargetedOperatorNames: [
        ...resolvedParameters.intensificationTargetedOperatorNames,
      ],
      intensificationTargetedSelectionRate: resolvedParameters.intensificationTargetedSelectionRate,
      intensificationEarlyStopNoBestImproveIterations:
        resolvedParameters.intensificationEarlyStopNoBestImproveIterations,
      intensificationBudgetFractionOfMaxIterations:
        resolvedParameters.intensificationBudgetFractionOfMaxIterations,
      operatorSelectionMode: resolvedParameters.operatorSelectionMode,
      onProgressMode: 'await',
      cloneState: (state) => ({
        ...state,
        schedule: state.schedule.map((entry: ScheduleEntry) => ({ ...entry })),
      }),
      logging: {
        enabled: true,
        output: resolvedSALogging.output,
        level: resolvedSALogging.level,
        logInterval: 100,
        filePath: resolvedSALogging.filePath,
      },
      onProgress: async (
        iteration: number,
        cost: number,
        temperature: number,
        _state: TimetableState | null,
        stats: ProgressStats,
      ) => {
        const currentPhase = normalizeProgressPhase(stats.phase);

        if (iteration % 500 === 0) {
          const cancelled = await redisClient.get(`optimization:cancel:${optimizationId}`);
          if (cancelled) {
            console.log(
              `🛑 Cancellation detected for ${optimizationId} at iteration ${iteration} — halting solver`,
            );

            await batchWriter.flush();
            await redisClient.del(`optimization:cancel:${optimizationId}`);

            if (signalCancelled) signalCancelled();
            throw new OptimizationCancelledError(optimizationId);
          }
        }

        latestStats = {
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          reheatingCount: stats.reheatingCount,
          bestCostIteration: stats.bestCostIteration,
        };

        await saveProgressToRedis(optimizationId, {
          iteration,
          cost,
          bestCost: stats.bestCost,
          temperature,
          hardViolations: stats.hardViolations,
          softViolations: stats.softViolations,
          tabuHits: stats.tabuHits,
          tabuSize: stats.tabuSize,
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          totalReheats: stats.reheatingCount,
          convergenceIteration: stats.bestCostIteration,
          stagnationCount: stats.stagnationCount,
          phase: currentPhase,
          timestamp: Date.now(),
        });

        await job.updateProgress({
          optimizationId: job.id,
          iteration,
          currentCost: cost,
          bestCost: stats.bestCost,
          temperature,
          hardViolations: stats.hardViolations,
          softViolations: stats.softViolations,
          tabuHits: stats.tabuHits,
          tabuSize: stats.tabuSize,
          progress: stats.progressPercent,
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          totalReheats: stats.reheatingCount,
          convergenceIteration: stats.bestCostIteration,
          stagnationCount: stats.stagnationCount,
          phase: currentPhase,
        });

        if (batchWriter) {
          batchWriter.add({
            optimizationId,
            iteration,
            cost,
            temperature,
            hardViolations: stats.hardViolations,
            softViolations: stats.softViolations,
            tabuHits: stats.tabuHits,
            tabuSize: stats.tabuSize,
            bestCost: stats.bestCost,
            acceptedMoves: stats.acceptedMoves,
            rejectedMoves: stats.rejectedMoves,
            totalReheats: stats.reheatingCount,
            stagnationCount: stats.stagnationCount,
            phase: currentPhase,
            improvement: stats.improvement,
          });
        }

        if (performanceCollector) {
          performanceCollector.recordIteration(0);
        }

        if (iteration % 1000 === 0) {
          console.log(`\n📊 Iteration ${iteration}:`);
          console.log(memoryProfiler.getFormattedStats());
          console.log('Cache Stats:', {
            ...getCacheStats(),
            preferredTimeCache: getPreferredTimeCacheStats(),
          });
          console.log('Batch Writer Stats:', batchWriter.getStats());
        }

        if (iteration % 2000 === 0 && iteration > 0) {
          await updateOptimizationResult(optimizationId, {
            iterations: iteration,
            hardViolations: stats.hardViolations,
            softViolations: stats.softViolations,
          });
        }
      },
    };

    // Run optimization with cancellation support via Promise.race
    console.log('\n⚙️  Running optimization...');
    const constraints = buildConstraints();
    const solver = new SimulatedAnnealing(initialState, constraints, moveGenerators, config);

    const raceResult = await Promise.race([
      solver.solve().then((solution) => ({ type: 'completed' as const, solution })),
      cancelledPromise.then(() => ({ type: 'cancelled' as const, solution: null })),
    ]);

    if (raceResult.type === 'cancelled') {
      console.log(`\n🛑 Optimization ${optimizationId} cancelled — solver halted via Promise.race`);
      await updateOptimizationResult(optimizationId, {
        status: OptimizationStatus.CANCELLED,
        errorMessage: null,
      });
      await cleanupWorkerResources('cancelled');
      return { success: false, cancelled: true, optimizationId };
    }

    const solution = raceResult.solution!;
    const totalIterations = solution.iterations;

    const executionTime = Date.now() - startTime;

    // Flush any remaining iterations in batch writer
    await batchWriter.flush();

    // Log performance metrics
    console.log('\n📈 Performance Metrics:');
    console.log(performanceCollector.getReport());
    console.log(memoryProfiler.getFormattedStats());

    console.log('\n✨ OPTIMIZATION COMPLETE!');
    console.log(`   Final fitness: ${solution.fitness.toFixed(2)}`);
    console.log(`   Hard violations: ${solution.hardViolations}`);
    console.log(`   Soft violations: ${solution.softViolations}`);
    console.log(`   Total iterations: ${totalIterations}`);
    console.log(`   Execution time: ${(executionTime / 1000).toFixed(2)}s`);
    const stopReason =
      solution.finalTemperature <= resolvedParameters.minTemperature
        ? 'min-temperature-reached'
        : 'max-iterations-reached';
    console.log(`   Final temperature: ${solution.finalTemperature}`);
    console.log(`   Stop reason: ${stopReason}`);

    const whitelistStats = solution.state.schedule.reduce(
      (acc, entry) => {
        const allowedRooms = entry.allowedRooms ?? [];
        if (allowedRooms.length === 0) return acc;

        if (allowedRooms.includes(entry.room)) {
          acc.preferred += 1;
        } else {
          acc.fallback += 1;
        }
        return acc;
      },
      { preferred: 0, fallback: 0 },
    );
    console.log(
      `   Room whitelist usage: preferred=${whitelistStats.preferred}, fallback=${whitelistStats.fallback}`,
    );
    summarizeDiagnostics(solution.diagnostics, resolvedParameters.enableIntensification);

    // Update optimization result
    const finalStats = latestStats as {
      initialCost: number;
      improvement: number;
      acceptedMoves: number;
      rejectedMoves: number;
      reheatingCount: number;
      bestCostIteration: number;
    } | null;
    const initialCost = finalStats ? finalStats.initialCost : (
      solution.violations.length > 0
        ? solution.fitness + solution.violations.reduce((sum, v) => sum + (v as any).penalty, 0)
        : solution.fitness
    );

    const improvement = finalStats ? finalStats.improvement : (
      initialCost > 0
        ? ((initialCost - solution.fitness) / initialCost) * 100
        : 0
    );

    const acceptedMoves = finalStats ? finalStats.acceptedMoves : 0;
    const rejectedMoves = finalStats ? finalStats.rejectedMoves : Math.max(0, totalIterations - acceptedMoves);
    const totalReheats = finalStats ? finalStats.reheatingCount : (solution.reheats ?? 0);
    const convergenceIteration = finalStats ? finalStats.bestCostIteration : 0;

    await updateOptimizationResult(optimizationId, {
      status: OptimizationStatus.COMPLETED,
      initialCost,
      finalCost: solution.fitness,
      improvement,
      hardViolations: solution.hardViolations,
      softViolations: solution.softViolations,
      executionTime,
      iterations: totalIterations,
      acceptedMoves,
      rejectedMoves,
      totalReheats,
      convergenceIteration,
      errorMessage: null,
    } as any);

    await logActivity(
      optimization.userId ?? null,
      ActivityType.OPTIMIZATION_COMPLETED,
      `Optimization completed: ${optimization.name} with cost ${solution.fitness}`,
      {
        entityType: 'optimization',
        entityId: optimizationId,
        entityLabel: optimization.name,
        action: 'complete',
        details: {
          optimizationId,
          name: optimization.name,
          algorithmType: optimization.algorithmType,
          finalCost: solution.fitness,
          hardViolations: solution.hardViolations,
          softViolations: solution.softViolations,
        },
      },
    );

    // Save final iteration
    await saveOptimizationIteration(
      optimizationId,
      totalIterations,
      solution.fitness,
      solution.finalTemperature,
      solution.hardViolations,
      solution.softViolations,
      0,
      solution.fitness  // bestCost = final fitness
    );

    // Save operator statistics
    console.log('\n📊 Saving operator statistics...');
    await saveOperatorStats(optimizationId, solution.operatorStats);

    // Save constraint violations
    console.log('\n⚠️ Saving constraint violations...');
    if (solution.violations.length > 0) {
      await saveViolations(
        optimizationId,
        solution.violations.map((v) => ({
          constraintType: v.constraintType as 'hard' | 'soft',
          constraintName: v.constraintName,
          description: v.description,
          penalty: v.score,
        }))
      );
    }

    // Save schedule entries
    console.log('\n💾 Saving schedule entries to database...');
      
      // Helper function to convert time to slot number
      const timeToSlot = (timeStr: string): number => {
        const [hours = 0, minutes = 0] = timeStr.split(':').map(Number);
        const totalMinutes = hours * 60 + minutes;
        const firstSlotMinutes = 7 * 60 + 30; // 07:30
        const slotDuration = 50;
        return Math.floor((totalMinutes - firstSlotMinutes) / slotDuration) + 1;
      };
      
      // Helper function to map day name to enum (Prisma uses English day names)
      const mapDayToEnum = (day: string): string => {
        const dayMap: Record<string, string> = {
          'Monday': 'MONDAY',
          'Tuesday': 'TUESDAY',
          'Wednesday': 'WEDNESDAY',
          'Thursday': 'THURSDAY',
          'Friday': 'FRIDAY',
          'Saturday': 'SATURDAY',
          'Sunday': 'SUNDAY',
        };
        return dayMap[day] || day.toUpperCase();
      };
      
      // Debug: Check schedule content
      console.log(`   📊 Schedule has ${solution.state.schedule.length} entries`);
      if (solution.state.schedule.length > 0) {
        const sample = solution.state.schedule[0]!;
        console.log(`   📋 Sample entry:`, {
          classId: sample.classId,
          lecturers: sample.lecturers?.length,
          room: sample.room,
          day: sample.timeSlot?.day,
          startTime: sample.timeSlot?.startTime,
          sks: sample.sks,
        });
      }
      
      // Analyze entries before saving
      const emptyLecturerEntries = solution.state.schedule.filter(e => !e.lecturers || e.lecturers.length === 0 || !e.lecturers[0]);
      if (emptyLecturerEntries.length > 0) {
        console.warn(`⚠️  WARNING: ${emptyLecturerEntries.length} entries have empty lecturers!`);
        console.warn(`   Sample entries with empty lecturers:`);
        emptyLecturerEntries.slice(0, 3).forEach(e => {
          console.warn(`     - ${e.classId} (${e.className}): lecturers=[${e.lecturers?.join(', ') || 'EMPTY'}]`);
        });
      }

      const entries = solution.state.schedule.map((entry) => {
        const day = entry.timeSlot?.day || 'Monday';
        const startTime = entry.timeSlot?.startTime || '07:30';
        const sks = entry.sks || 3;
        const endTime = entry.timeSlot?.endTime || calculateEndTime(startTime, sks, day).endTime;

        return {
          courseId: entry.classId,  // classId is the course code
          className: typeof entry.class === 'string' ? entry.class : entry.class?.[0] || '',  // Ensure string
          lecturerId: entry.lecturers?.[0] || '',  // Take first lecturer - CAN BE EMPTY!
          roomId: entry.room,
          day: mapDayToEnum(day),
          startSlot: timeToSlot(startTime),
          duration: sks,
          startTime,
          endTime,
        };
      });

      // Log entries with empty lecturer codes
      const entriesWithEmptyLecturer = entries.filter(e => !e.lecturerId);
      if (entriesWithEmptyLecturer.length > 0) {
        console.warn(`⚠️  ${entriesWithEmptyLecturer.length} prepared entries have empty lecturerId`);
      }

      console.log(`   📝 Prepared ${entries.length} entries for saving`);
      if (entries.length > 0) {
        console.log(`   📋 Sample prepared entry:`, entries[0]);
      }

      const saveResult = await saveScheduleEntries(optimizationId, entries);

      // Log detailed validation report
      console.log(`\n📊 =========================================`);
      console.log(`📊 SCHEDULE SAVING VALIDATION REPORT`);
      console.log(`📊 =========================================`);
      console.log(`📊 Total entries from optimizer: ${saveResult.validationReport.totalReceived}`);
      console.log(`📊 Valid entries (found in DB):   ${saveResult.validationReport.validCount}`);
      console.log(`📊 Invalid entries:               ${saveResult.validationReport.invalidCount}`);
      console.log(`📊 Successfully saved:            ${saveResult.validationReport.savedCount}`);
      console.log(`📊 -----------------------------------------`);
      console.log(`📊 Missing courses:    ${saveResult.validationReport.missingCourses}`);
      console.log(`📊 Missing lecturers:  ${saveResult.validationReport.missingLecturers}`);
      console.log(`📊 Missing rooms:      ${saveResult.validationReport.missingRooms}`);
      console.log(`📊 =========================================`);

      if (saveResult.validationReport.sampleInvalidEntries.length > 0) {
        console.log(`\n❌ SAMPLE INVALID ENTRIES:`);
        saveResult.validationReport.sampleInvalidEntries.forEach((entry, idx) => {
          console.log(`   [${idx + 1}] Course: ${entry.courseId}, Lecturer: "${entry.lecturerId}", Room: ${entry.roomId}`);
          console.log(`       → ${entry.reasons.join(', ')}`);
        });
      }

      // Store validation report in optimization result
      await updateOptimizationResult(optimizationId, {
        errorMessage: saveResult.validationReport.invalidCount > 0
          ? `Saved ${saveResult.validationReport.savedCount}/${saveResult.validationReport.totalReceived} entries. ${saveResult.validationReport.missingLecturers} missing lecturers, ${saveResult.validationReport.missingCourses} missing courses.`
          : null,
      });

      console.log(`✅ Saved ${saveResult.result.count} schedule entries to database`);

    await cleanupWorkerResources('completed');

    // Return result
    return {
      success: true,
      optimizationId,
      fitness: solution.fitness,
      hardViolations: solution.hardViolations,
      softViolations: solution.softViolations,
      iterations: totalIterations,
      maxIterations: resolvedParameters.maxIterations,
      executionTime,
      schedule: solution.state.schedule,
      validationReport: saveResult.validationReport,
      diagnostics: solution.diagnostics ?? null,
    };

  } catch (error) {
    if (error instanceof OptimizationCancelledError) {
      console.log(`\n🛑 Optimization ${optimizationId} cancelled`);
      await updateOptimizationResult(optimizationId, {
        status: OptimizationStatus.CANCELLED,
        errorMessage: null,
      });
      await cleanupWorkerResources('cancelled');
      return { success: false, cancelled: true, optimizationId };
    }

    const mappedErrorMessage = mapOptimizationErrorMessage(error);
    console.error('\n❌ OPTIMIZATION FAILED:', {
      mappedErrorMessage,
      errorName: error instanceof Error ? error.name : typeof error,
      error,
    });
    
    await cleanupWorkerResources('failed');
    
    // Update optimization result with error
    await updateOptimizationResult(optimizationId, {
      status: OptimizationStatus.FAILED,
      errorMessage: mappedErrorMessage,
    });

    await logActivity(
      optimization?.userId ?? null,
      ActivityType.OPTIMIZATION_FAILED,
      `Optimization failed: ${optimization?.name ?? optimizationId}`,
      {
        entityType: 'optimization',
        entityId: optimizationId,
        entityLabel: optimization?.name ?? optimizationId,
        action: 'fail',
        details: {
          optimizationId,
          name: optimization?.name ?? optimizationId,
          algorithmType: optimization?.algorithmType ?? algorithmType,
          errorMessage: mappedErrorMessage,
        },
      },
    );

    throw error instanceof Error ? error : new Error(mappedErrorMessage);
  } finally {
    await cleanupWorkerResources('finally');
  }
}

/**
 * Create and start the optimization worker
 */
export function createOptimizationWorker() {
  console.log('🔄 Creating BullMQ optimization worker...');
  const startupSALogging = resolveSALoggingConfig();

  console.log('🗂️ timetable-sa logging configuration:', {
    output: startupSALogging.output,
    level: startupSALogging.level,
    directory: startupSALogging.directory,
    retentionDays: startupSALogging.retentionDays,
  });
  cleanupOldSALogFiles(
    startupSALogging.directory,
    startupSALogging.retentionDays,
  );

  const worker = new Worker('optimization', processOptimizationJob, {
    connection,
    concurrency: 1, // Process one optimization at a time
    limiter: {
      max: 1,
      duration: 1000,
    },
    lockDuration: 600000, // 10 minutes - prevent job stalling for long optimizations
    maxStalledCount: 5, // Allow 5 stall attempts before failing
    stalledInterval: 60000, // Check for stalled jobs every 60 seconds (default is 30s)
  });

  // Handle worker events
  worker.on('completed', (job, result) => {
    console.log(`✅ Job ${job.id} completed successfully`);
  });

  worker.on('failed', (job, err) => {
    console.error(`❌ Job ${job?.id} failed:`, err.message);
  });

  worker.on('progress', (job, progress) => {
    if (typeof progress === 'object') {
      const progressData = progress as { progress?: number; iteration?: number };
      console.log(`📊 Job ${job.id} progress: ${progressData.progress?.toFixed(2)}% (Iteration ${progressData.iteration})`);
    }
  });

  worker.on('error', (err) => {
    console.error('Worker error:', err);
  });

  console.log('✅ Optimization worker started and listening for jobs');

  return worker;
}

export default createOptimizationWorker;
