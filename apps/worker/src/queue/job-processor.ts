import type { Job } from 'bullmq';
import {
  SimulatedAnnealing,
  SAConfigError,
  ConstraintValidationError,
  SolveConcurrencyError,
  SolveCancelledError,
} from 'timetable-sa';
import type { SAConfig, ProgressStats, SolverDiagnostics } from 'timetable-sa';
import { ActivityType, OptimizationStatus, Prisma } from '@sijaku/database';
import type { TimetableState, ScheduleEntry } from '../types/index.js';
import {
  generateInitialSolution,
  type InitialPlacementReport,
} from '../utils/initial-solution.js';
import { calculateEndTime } from '../utils/time.js';
import {
  clearPreferredTimeCache,
  getPreferredTimeCacheStats,
} from '../constraints/soft/index.js';
import {
  logActivity,
  saveOptimizationIteration,
  updateOptimizationResult,
  saveScheduleEntries,
  getOptimizationData,
  summarizeOptimizationMasterData,
  getOptimizationResult,
  saveOperatorStats,
  saveViolations,
} from '../database/index.js';
import {
  buildOptimizationMasterDataUnavailableMessage,
  hasOptimizationMasterData,
} from '../database/optimization-master-data.js';
import {
  createIterationBatchWriter,
  bulkInsertIterations,
  MemoryProfiler,
  PerformanceCollector,
} from '../utils/performance/index.js';
import { clearAllCaches, getCacheStats } from '../utils/cache.js';
import {
  transformCoursesData,
  transformLecturersData,
  transformRoomsData,
} from './data-transformers.js';
import { buildConstraints, buildMoveGenerators } from './solver-factory.js';
import { resolveSolverParameters } from './solver-parameters.js';
import { resolveSALoggingConfig } from './solver-logging.js';
import {
  normalizeProgressPhase,
  progressRedisClient,
  saveProgressToRedis,
} from './progress-reporter.js';

export const INITIAL_SOLUTION_INFEASIBLE = 'INITIAL_SOLUTION_INFEASIBLE';

export class InitialSolutionInfeasibleError extends Error {
  readonly code = INITIAL_SOLUTION_INFEASIBLE;

  constructor(readonly report: InitialPlacementReport) {
    super(
      `${report.unplacedClasses.length} class(es) could not be placed during initial solution generation.`,
    );
    this.name = 'InitialSolutionInfeasibleError';
  }
}

export function mapOptimizationErrorMessage(error: unknown): string {
  if (error instanceof InitialSolutionInfeasibleError) {
    return error.message;
  }
  if (error instanceof SolveCancelledError) {
    return `Optimization cancelled: ${error.message}`;
  }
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

function assertOptimizationMasterDataAvailable(
  summary: ReturnType<typeof summarizeOptimizationMasterData>,
) {
  if (!hasOptimizationMasterData(summary)) {
    throw new Error(buildOptimizationMasterDataUnavailableMessage(summary));
  }
}

export function summarizeDiagnostics(
  diagnostics: SolverDiagnostics | undefined,
  intensificationEnabled: boolean,
) {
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

function timeToSlot(timeStr: string): number {
  const [hours = 0, minutes = 0] = timeStr.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes;
  const firstSlotMinutes = 7 * 60 + 30;
  const slotDuration = 50;
  return Math.floor((totalMinutes - firstSlotMinutes) / slotDuration) + 1;
}

function mapDayToEnum(day: string): string {
  const dayMap: Record<string, string> = {
    Monday: 'MONDAY',
    Tuesday: 'TUESDAY',
    Wednesday: 'WEDNESDAY',
    Thursday: 'THURSDAY',
    Friday: 'FRIDAY',
    Saturday: 'SATURDAY',
    Sunday: 'SUNDAY',
  };
  return dayMap[day] || day.toUpperCase();
}

/**
 * Processes one BullMQ optimization job from payload normalization through
 * solver execution, progress persistence, cancellation handling, and database
 * result writes.
 */
export async function processOptimizationJob(job: Job) {
  const { optimizationId, versionId, algorithmType, parameters } = job.data;

  console.log(
    `🚀 Starting optimization job ${job.id} (Algorithm: ${algorithmType})`,
  );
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

  // const memoryProfiler = new MemoryProfiler({ maxSnapshots: 100 });
  // const performanceCollector = new PerformanceCollector();
  // performanceCollector.start();

  const lockExtensionInterval = setInterval(async () => {
    try {
      await (job as any).extendLock(600000);
      console.log(`🔒 Extended job lock for ${job.id}`);
    } catch (error) {
      console.error(`❌ Failed to extend lock for job ${job.id}:`, error);
    }
  }, 30000);

  const batchWriter = createIterationBatchWriter(
    optimizationId,
    async (iterations) => {
      const { getPrisma } = await import('../database/index.js');
      const prisma = await getPrisma();
      await bulkInsertIterations(prisma, optimizationId, iterations);
      console.log(`💾 Bulk inserted ${iterations.length} iterations`);
    },
    100,
  );

  let cleanupComplete = false;
  let optimization: Awaited<ReturnType<typeof getOptimizationResult>> | null =
    null;
  const abortController = new AbortController();
  const cancellationKey = `optimization:cancel:${optimizationId}`;
  const progressKey = `optimization:progress:${optimizationId}`;
  let cancellationLogged = false;

  async function checkCancellation(iteration?: number): Promise<boolean> {
    if (abortController.signal.aborted) return true;

    let cancelled: string | null = null;

    try {
      cancelled = await progressRedisClient.get(cancellationKey);
    } catch (error) {
      console.error('Failed to read cancellation state from Redis:', error);
      return false;
    }

    if (!cancelled) return false;

    if (!cancellationLogged) {
      console.log(
        `Cancellation detected for ${optimizationId}${iteration == null ? '' : ` at iteration ${iteration}`} - aborting solver`,
      );
      cancellationLogged = true;
    }

    abortController.abort();
    return true;
  }

  async function cleanupWorkerResources(
    reason: 'completed' | 'failed' | 'cancelled' | 'finally',
  ) {
    if (cleanupComplete) return;
    cleanupComplete = true;

    clearInterval(lockExtensionInterval);

    try {
      await batchWriter.destroy();
    } catch (error) {
      console.error('Error destroying batch writer:', error);
    }

    // memoryProfiler.destroy();
    // performanceCollector.destroy();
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

    console.log('📂 Loading optimization data from database...');
    const data = await getOptimizationData(versionId);
    const masterDataSummary = summarizeOptimizationMasterData(data);
    console.log('📊 Optimization master data summary:', masterDataSummary);
    assertOptimizationMasterDataAvailable(masterDataSummary);

    // console.log(memoryProfiler.getFormattedStats());
    console.log('Worker Runtime Stats:', {
      batchWriter: batchWriter.getStats(),
      caches: getCacheStats(),
      preferredTimeCache: getPreferredTimeCacheStats(),
    });

    const optimizationData = {
      classes: transformCoursesData(data.courses),
      lecturers: transformLecturersData(data.lecturers),
      rooms: transformRoomsData(data.rooms),
    };

    console.log(
      `✅ Data loaded: ${optimizationData.classes.length} courses, ${optimizationData.lecturers.length} lecturers, ${optimizationData.rooms.length} rooms`,
    );

    console.log('\n🏗️  Generating initial timetable...');
    const initialSolutionSeed = Math.floor(Math.random() * 2_147_483_647);
    console.log(`🎲 Initial solution seed: ${initialSolutionSeed}`);
    const initialState = generateInitialSolution(optimizationData, {
      randomize: true,
      seed: initialSolutionSeed,
    });

    if (initialState.initialPlacementReport.unplacedClasses.length > 0) {
      throw new InitialSolutionInfeasibleError(
        initialState.initialPlacementReport,
      );
    }

    const moveGenerators = buildMoveGenerators();

    let latestStats: {
      initialCost: number;
      improvement: number;
      acceptedMoves: number;
      rejectedMoves: number;
      reheatingCount: number;
      bestCostIteration: number;
    } | null = null;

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
      intensificationStagnationLimit:
        resolvedParameters.intensificationStagnationLimit,
      intensificationStartTemperatureMode:
        resolvedParameters.intensificationStartTemperatureMode,
      intensificationStartTempMultiplier:
        resolvedParameters.intensificationStartTempMultiplier,
      intensificationStartTempCapRatio:
        resolvedParameters.intensificationStartTempCapRatio,
      intensificationUseTabu: resolvedParameters.intensificationUseTabu,
      intensificationTargetedOperatorNames: [
        ...resolvedParameters.intensificationTargetedOperatorNames,
      ],
      intensificationTargetedSelectionRate:
        resolvedParameters.intensificationTargetedSelectionRate,
      intensificationEarlyStopNoBestImproveIterations:
        resolvedParameters.intensificationEarlyStopNoBestImproveIterations,
      intensificationBudgetFractionOfMaxIterations:
        resolvedParameters.intensificationBudgetFractionOfMaxIterations,
      operatorSelectionMode: resolvedParameters.operatorSelectionMode,
      onProgressMode: 'await',
      cancelSignal: abortController.signal,
      cloneState: (state) => ({
        ...state,
        schedule: state.schedule.map((entry: ScheduleEntry) => ({ ...entry })),
      }),
      logging: {
        enabled: true,
        output: resolvedSALogging.output,
        level: resolvedSALogging.level,
        logInterval: resolvedParameters.logInterval,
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

        if (abortController.signal.aborted) {
          return;
        }

        if (iteration % 100 === 0 && (await checkCancellation(iteration))) {
          return;
        }

        latestStats = {
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          reheatingCount: stats.reheatingCount,
          bestCostIteration: stats.bestCostIteration,
        };

        if (abortController.signal.aborted) {
          return;
        }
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

        if (abortController.signal.aborted) {
          return;
        }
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

        if (abortController.signal.aborted) {
          return;
        }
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

        if (abortController.signal.aborted) {
          return;
        }
        // performanceCollector.recordIteration(0);

        if (iteration % 1000 === 0) {
          console.log(`\n📊 Iteration ${iteration}:`);
          // console.log(memoryProfiler.getFormattedStats());
          console.log('Cache Stats:', {
            ...getCacheStats(),
            preferredTimeCache: getPreferredTimeCacheStats(),
          });
          console.log('Batch Writer Stats:', batchWriter.getStats());
        }

        if (iteration % 2000 === 0 && iteration > 0) {
          if (abortController.signal.aborted) {
            return;
          }
          await updateOptimizationResult(optimizationId, {
            iterations: iteration,
            hardViolations: stats.hardViolations,
            softViolations: stats.softViolations,
          });
        }
      },
    };

    console.log('\n⚙️  Running optimization...');
    const constraints = buildConstraints();
    const solver = new SimulatedAnnealing(
      initialState,
      constraints,
      moveGenerators,
      config,
    );

    const solution = await solver.solve();
    const totalIterations = solution.iterations;
    const executionTime = Date.now() - startTime;

    if (solution.state.schedule.length === 0) {
      throw new Error(
        `Optimization produced 0 schedule entries. ${buildOptimizationMasterDataUnavailableMessage(masterDataSummary)}`,
      );
    }

    try {
      await batchWriter.flush();
    } catch (error) {
      console.error(
        'Final iteration batch flush failed; continuing with optimization finalization:',
        error,
      );
    }

    console.log('\n📈 Performance Metrics:');
    // console.log(performanceCollector.getReport());
    // console.log(memoryProfiler.getFormattedStats());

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

    const roomAllowlistStats = solution.state.schedule.reduce(
      (acc, entry) => {
        const allowedRooms = entry.allowedRooms ?? [];
        if (allowedRooms.length === 0) return acc;

        if (allowedRooms.includes(entry.room)) {
          acc.compliant += 1;
        } else {
          acc.outsideAllowlist += 1;
        }
        return acc;
      },
      { compliant: 0, outsideAllowlist: 0 },
    );
    console.log(
      `   Room allowlist usage: compliant=${roomAllowlistStats.compliant}, outsideAllowlist=${roomAllowlistStats.outsideAllowlist}`,
    );
    summarizeDiagnostics(
      solution.diagnostics,
      resolvedParameters.enableIntensification,
    );

    const finalStats = latestStats as {
      initialCost: number;
      improvement: number;
      acceptedMoves: number;
      rejectedMoves: number;
      reheatingCount: number;
      bestCostIteration: number;
    } | null;
    const initialCost = finalStats
      ? finalStats.initialCost
      : solution.violations.length > 0
        ? solution.fitness +
          solution.violations.reduce((sum, v) => sum + (v as any).penalty, 0)
        : solution.fitness;

    const improvement = finalStats
      ? finalStats.improvement
      : initialCost > 0
        ? ((initialCost - solution.fitness) / initialCost) * 100
        : 0;

    const acceptedMoves = finalStats ? finalStats.acceptedMoves : 0;
    const rejectedMoves = finalStats
      ? finalStats.rejectedMoves
      : Math.max(0, totalIterations - acceptedMoves);
    const totalReheats = finalStats
      ? finalStats.reheatingCount
      : (solution.reheats ?? 0);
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
      failureCode: null,
      failureDetails: Prisma.DbNull,
      unplacedCount: 0,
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

    await saveOptimizationIteration(
      optimizationId,
      totalIterations,
      solution.fitness,
      solution.finalTemperature,
      solution.hardViolations,
      solution.softViolations,
      0,
      solution.fitness,
    );

    console.log('\n📊 Saving operator statistics...');
    await saveOperatorStats(optimizationId, solution.operatorStats);

    console.log('\n⚠️ Saving constraint violations...');
    if (solution.violations.length > 0) {
      await saveViolations(
        optimizationId,
        solution.violations.map((v) => ({
          constraintType: v.constraintType as 'hard' | 'soft',
          constraintName: v.constraintName,
          description: v.description,
          penalty: v.score,
        })),
      );
    }

    console.log('\n💾 Saving schedule entries to database...');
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

    const emptyLecturerEntries = solution.state.schedule.filter(
      (e) => !e.lecturers || e.lecturers.length === 0 || !e.lecturers[0],
    );
    if (emptyLecturerEntries.length > 0) {
      console.warn(
        `⚠️  WARNING: ${emptyLecturerEntries.length} entries have empty lecturers!`,
      );
      console.warn(`   Sample entries with empty lecturers:`);
      emptyLecturerEntries.slice(0, 3).forEach((e) => {
        console.warn(
          `     - ${e.classId} (${e.className}): lecturers=[${e.lecturers?.join(', ') || 'EMPTY'}]`,
        );
      });
    }

    const entries = solution.state.schedule.map((entry) => {
      const day = entry.timeSlot?.day || 'Monday';
      const startTime = entry.timeSlot?.startTime || '07:30';
      const sks = entry.sks || 3;
      const endTime =
        entry.timeSlot?.endTime ||
        calculateEndTime(startTime, sks, day).endTime;

      return {
        courseId: entry.classId,
        className:
          typeof entry.class === 'string'
            ? entry.class
            : entry.class?.[0] || '',
        lecturerId: entry.lecturers?.[0] || '',
        roomId: entry.room,
        day: mapDayToEnum(day),
        startSlot: timeToSlot(startTime),
        duration: sks,
        startTime,
        endTime,
      };
    });

    const entriesWithEmptyLecturer = entries.filter((e) => !e.lecturerId);
    if (entriesWithEmptyLecturer.length > 0) {
      console.warn(
        `⚠️  ${entriesWithEmptyLecturer.length} prepared entries have empty lecturerId`,
      );
    }

    console.log(`   📝 Prepared ${entries.length} entries for saving`);
    if (entries.length > 0) {
      console.log(`   📋 Sample prepared entry:`, entries[0]);
    }

    const saveResult = await saveScheduleEntries(
      optimizationId,
      versionId,
      entries,
    );

    console.log(`\n📊 =========================================`);
    console.log(`📊 SCHEDULE SAVING VALIDATION REPORT`);
    console.log(`📊 =========================================`);
    console.log(
      `📊 Total entries from optimizer: ${saveResult.validationReport.totalReceived}`,
    );
    console.log(
      `📊 Valid entries (found in DB):   ${saveResult.validationReport.validCount}`,
    );
    console.log(
      `📊 Invalid entries:               ${saveResult.validationReport.invalidCount}`,
    );
    console.log(
      `📊 Successfully saved:            ${saveResult.validationReport.savedCount}`,
    );
    console.log(`📊 -----------------------------------------`);
    console.log(
      `📊 Missing courses:    ${saveResult.validationReport.missingCourses}`,
    );
    console.log(
      `📊 Missing lecturers:  ${saveResult.validationReport.missingLecturers}`,
    );
    console.log(
      `📊 Missing rooms:      ${saveResult.validationReport.missingRooms}`,
    );
    console.log(`📊 =========================================`);

    if (saveResult.validationReport.sampleInvalidEntries.length > 0) {
      console.log(`\n❌ SAMPLE INVALID ENTRIES:`);
      saveResult.validationReport.sampleInvalidEntries.forEach((entry, idx) => {
        console.log(
          `   [${idx + 1}] Course: ${entry.courseId}, Lecturer: "${entry.lecturerId}", Room: ${entry.roomId}`,
        );
        console.log(`       → ${entry.reasons.join(', ')}`);
      });
    }

    await updateOptimizationResult(optimizationId, {
      errorMessage:
        saveResult.validationReport.invalidCount > 0
          ? `Saved ${saveResult.validationReport.savedCount}/${saveResult.validationReport.totalReceived} entries. ${saveResult.validationReport.missingLecturers} missing lecturers, ${saveResult.validationReport.missingCourses} missing courses.`
          : null,
    });

    console.log(
      `✅ Saved ${saveResult.result.count} schedule entries to database`,
    );

    await cleanupWorkerResources('completed');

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
    if (error instanceof SolveCancelledError) {
      console.log(`\n🛑 Optimization ${optimizationId} cancelled`);
      await updateOptimizationResult(optimizationId, {
        status: OptimizationStatus.CANCELLED,
        errorMessage: null,
      });
      try {
        await progressRedisClient.del(cancellationKey);
        await progressRedisClient.del(progressKey);
      } catch (error) {
        console.error(
          'Failed to clear cancellation/progress keys from Redis:',
          error,
        );
      }
      await cleanupWorkerResources('cancelled');
      return { success: false, cancelled: true, optimizationId };
    }

    const mappedErrorMessage = mapOptimizationErrorMessage(error);
    const initialFailure =
      error instanceof InitialSolutionInfeasibleError ? error : null;
    console.error('\n❌ OPTIMIZATION FAILED:', {
      mappedErrorMessage,
      errorName: error instanceof Error ? error.name : typeof error,
      error,
    });

    await cleanupWorkerResources('failed');

    await updateOptimizationResult(optimizationId, {
      status: OptimizationStatus.FAILED,
      errorMessage: mappedErrorMessage,
      failureCode: initialFailure?.code ?? null,
      failureDetails: initialFailure
        ? ({
            stage: 'INITIAL_SOLUTION',
            totalClasses: initialFailure.report.totalClasses,
            placedCount: initialFailure.report.placedCount,
            strictPlacementCount: initialFailure.report.strictPlacementCount,
            fallbackPlacementCount:
              initialFailure.report.fallbackPlacementCount,
            forcePlacementCount: initialFailure.report.forcePlacementCount,
            unplacedClasses: initialFailure.report.unplacedClasses,
          } as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull,
      unplacedCount: initialFailure?.report.unplacedClasses.length ?? 0,
      executionTime: Date.now() - startTime,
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
          failureCode: initialFailure?.code ?? null,
          unplacedCount: initialFailure?.report.unplacedClasses.length ?? 0,
        },
      },
    );

    throw error instanceof Error ? error : new Error(mappedErrorMessage);
  } finally {
    await cleanupWorkerResources('finally');
  }
}
