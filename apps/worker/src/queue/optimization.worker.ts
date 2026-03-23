/**
 * BullMQ Worker for Optimization Jobs
 * Processes optimization jobs from the queue
 */

console.log('[WORKER] Loading optimization.worker.ts - DEBUG VERSION');

import { Worker, Job } from 'bullmq';
import { SimulatedAnnealing } from 'timetable-sa';
import type { SAConfig, Constraint, MoveGenerator, ProgressStats } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../types/index.js';
import { generateInitialSolution } from '../utils/initial-solution.js';
import {
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  NoFridayPrayConflict,
  MaxDailyPeriods,
  ClassTypeTime,
  SaturdayRestriction,
  FridayTimeRestriction,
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
  ResearchDay,
  TransitTime,
} from '../constraints/soft/index.js';
import {
  ChangeTimeSlot,
  ChangeRoom,
  SwapClasses,
  ChangeTimeSlotAndRoom,
  FixFridayPrayerConflict,
  FixLecturerConflict,
  FixRoomConflict,
  FixMaxDailyPeriods,
  FixRoomCapacity,
} from '../moves/index.js';
import { SwapFridayWithNonFriday } from '../moves/SwapFridayWithNonFriday.js';
import {
  saveOptimizationIteration,
  updateOptimizationResult,
  saveScheduleEntries,
  getOptimizationData,
  getOptimizationResult,
  saveOperatorStats,
  saveViolations,
} from '../database/index.js';
import { OptimizationStatus } from '@prisma/client';
import {
  createIterationBatchWriter,
  bulkInsertIterations,
  MemoryProfiler,
  PerformanceCollector,
  type IterationData,
} from '../utils/performance/index.js';
import Redis from 'ioredis';

// Redis connection
const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
};

// Redis client for real-time progress tracking
const redisClient = new Redis(connection);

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
    phase?: string;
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
  const progress = Math.min((iteration / 20000), 1); // 0-1 fraction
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
      rooms: course.rooms?.map((r: any) => r.room?.code).filter(Boolean).join(', ') || '',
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

/**
 * Transform lecturers data from database to Excel format for optimization
 */
function transformLecturersData(lecturers: any[]) {
  return lecturers.map((lecturer) => {
    // Format preferred times (DB now uses English day names like MONDAY)
    const preferredTimes = lecturer.preferredTimes || [];
    const preferredTimeStr = preferredTimes
      .map((pt: any) => {
        const startHour = Math.floor((pt.startSlot - 1) * 50 + 450) / 60; // Convert slot to hour
        const startMin = ((pt.startSlot - 1) * 50 + 450) % 60;
        const endHour = Math.floor((pt.endSlot) * 50 + 450) / 60;
        const endMin = ((pt.endSlot) * 50 + 450) % 60;
        // Convert MONDAY → Monday, etc.
        const dayName = pt.day.charAt(0) + pt.day.slice(1).toLowerCase();
        return `${String(Math.floor(startHour)).padStart(2, '0')}.${String(startMin).padStart(2, '0')} - ${String(Math.floor(endHour)).padStart(2, '0')}.${String(endMin).padStart(2, '0')} ${dayName}`;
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

  // Initialize performance monitoring
  const memoryProfiler = new MemoryProfiler({ maxSnapshots: 100 });
  const performanceCollector = new PerformanceCollector();
  performanceCollector.start();

  // Setup lock extension timer to prevent job stalling
  // BullMQ requires periodic lock extension for long-running jobs
  const lockExtensionInterval = setInterval(async () => {
    try {
      await job.extendLock(600000); // Extend lock by 10 minutes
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

  try {
    // Get optimization data from database
    console.log('📂 Loading optimization data from database...');
    const data = await getOptimizationData();
    
    // Log initial memory state
    console.log(memoryProfiler.getFormattedStats());

    // Transform data
    const optimizationData = {
      classes: transformCoursesData(data.courses),
      lecturers: transformLecturersData(data.lecturers),
      rooms: transformRoomsData(data.rooms),
    };    

    console.log(`✅ Data loaded: ${optimizationData.classes.length} courses, ${optimizationData.lecturers.length} lecturers, ${optimizationData.rooms.length} rooms`);

    // Generate initial solution with deterministic seed
    console.log('\n🏗️  Generating initial timetable...');
    const initialState = generateInitialSolution(optimizationData, { randomize: true, seed: 12345 });

    // Define constraints
    const constraints: Constraint<TimetableState>[] = [
      // Hard constraints
      new NoLecturerConflict(),
      new NoRoomConflict(),
      new RoomCapacity(),
      new NoProdiConflict(),
      new NoFridayPrayConflict(),
      new MaxDailyPeriods(),
      new ClassTypeTime(),
      new SaturdayRestriction(),
      new FridayTimeRestriction(),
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
      new OverflowPenalty(10),
    ];

    // Define move generators
    const moveGenerators: MoveGenerator<TimetableState>[] = [
      new FixFridayPrayerConflict(),
      new SwapFridayWithNonFriday(),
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

    // Track accepted moves for per-iteration acceptance status
    let previousAcceptedMoves = 0;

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
      initialTemperature: parameters?.initialTemperature || 100000,
      minTemperature: parameters?.minTemperature || 0.0000001,
      coolingRate: parameters?.coolingRate || 0.9995,
      maxIterations: parameters?.maxIterations || 20000,
      hardConstraintWeight: parameters?.hardConstraintWeight || 100000,
      reheatingThreshold: parameters?.reheatingThreshold || 500,
      reheatingFactor: parameters?.reheatingFactor || 150,
      maxReheats: parameters?.maxReheats || 10,
      tabuSearchEnabled: parameters?.tabuSearchEnabled ?? true,
      tabuTenure: parameters?.tabuTenure || 50,
      maxTabuListSize: parameters?.maxTabuListSize || 1000,
      aspirationEnabled: parameters?.aspirationEnabled ?? true,
      enableIntensification: parameters?.enableIntensification ?? false,
      intensificationIterations: parameters?.intensificationIterations || 2000,
      operatorSelectionMode: 'hybrid',
      cloneState: (state) => ({
        ...state,
        schedule: state.schedule.map((entry: ScheduleEntry) => ({ ...entry })),
      }),
      logging: {
        enabled: true,
        level: 'info',
        logInterval: 500,
      },
      // onProgress callback v2.3.0: Real-time progress tracking
      onProgress: async (iteration: number, cost: number, temperature: number, _state: TimetableState | null, stats: ProgressStats) => {
        
        // Check cancellation flag in Redis every 500 iterations
        if (iteration % 500 === 0) {
          const cancelled = await redisClient.get(`optimization:cancel:${optimizationId}`);
          if (cancelled) {
            console.log(`🛑 Cancellation detected for ${optimizationId} at iteration ${iteration} — halting solver`);

            // Clean up resources before freezing
            clearInterval(lockExtensionInterval);
            await batchWriter.flush();
            await batchWriter.destroy();
            memoryProfiler.destroy();
            await redisClient.del(`optimization:cancel:${optimizationId}`);

            // Signal the Promise.race that cancellation is done
            if (signalCancelled) signalCancelled();

            // Freeze the solver by never resolving — the library awaits this,
            // so the solver loop stops here permanently.
            await new Promise(() => {});
          }
        }

        // Store latest stats for final update (v2.4.0)
        latestStats = {
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          reheatingCount: stats.reheatingCount,
          bestCostIteration: stats.bestCostIteration,
        };


        // Save progress to Redis for real-time API access
        // v2.4.0: tabuHits now counts tabu rejections, tabuSize is the list size
        await saveProgressToRedis(optimizationId, {
          iteration,
          cost,
          bestCost: stats.bestCost,
          temperature,
          hardViolations: stats.hardViolations,
          softViolations: stats.softViolations,
          tabuHits: stats.tabuHits,
          tabuSize: stats.tabuSize,
          // v2.4.0: Additional real-time metrics
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          totalReheats: stats.reheatingCount,
          convergenceIteration: stats.bestCostIteration,
          stagnationCount: stats.stagnationCount,
          phase: stats.phase,
          timestamp: Date.now(),
        });

        // Update BullMQ job progress for WebSocket broadcast - KIRIM SEMUA DATA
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
          progress: stats.progressPercent, // Convert 0-100 to 0-1
          // TAMBAH: Data untuk Stats Cards (v2.4.0 includes initialCost and improvement)
          initialCost: stats.initialCost,
          improvement: stats.improvement,
          acceptedMoves: stats.acceptedMoves,
          rejectedMoves: stats.rejectedMoves,
          totalReheats: stats.reheatingCount,
          convergenceIteration: stats.bestCostIteration,
          stagnationCount: stats.stagnationCount,
          phase: stats.phase,
        });

        // Add to batch writer (accumulates and flushes to database)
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
            // v2.4.0: Complete real-time metrics for history
            bestCost: stats.bestCost,
            acceptedMoves: stats.acceptedMoves,
            rejectedMoves: stats.rejectedMoves,
            totalReheats: stats.reheatingCount,
            stagnationCount: stats.stagnationCount,
            phase: stats.phase,
            improvement: stats.improvement,
          });
        }

        // Track performance metrics
        if (performanceCollector) {
          performanceCollector.recordIteration(0); // Duration tracked separately
        }

        // Log memory stats every 1000 iterations
        if (iteration % 1000 === 0) {
          console.log(`\n📊 Iteration ${iteration}:`);
          console.log(memoryProfiler.getFormattedStats());
        }

        // Update database with current progress every 2000 iterations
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
    const solver = new SimulatedAnnealing(initialState, constraints, moveGenerators, config);

    const raceResult = await Promise.race([
      solver.solve().then((solution) => ({ type: 'completed' as const, solution })),
      cancelledPromise.then(() => ({ type: 'cancelled' as const, solution: null })),
    ]);

    if (raceResult.type === 'cancelled') {
      console.log(`\n🛑 Optimization ${optimizationId} cancelled — solver halted via Promise.race`);
      // Resources already cleaned up inside onProgress before signalCancelled() was called
      return { success: false, cancelled: true, optimizationId };
    }

    const solution = raceResult.solution!;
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
    console.log(`   Total iterations: ${solution.iterations}`);
    console.log(`   Execution time: ${(executionTime / 1000).toFixed(2)}s`);

    // Cleanup
    await batchWriter.destroy();
    memoryProfiler.destroy();

    // Update optimization result
    // v2.4.0: Use latestStats if available for accurate initialCost and improvement
    const finalStats = latestStats as { initialCost: number; improvement: number; acceptedMoves: number; rejectedMoves: number; reheatingCount: number; bestCostIteration: number } | null;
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

    // Calculate accepted/rejected moves from tracked stats
    const acceptedMoves = finalStats ? finalStats.acceptedMoves : previousAcceptedMoves;
    const rejectedMoves = finalStats ? finalStats.rejectedMoves : (solution.iterations - acceptedMoves);

    // v2.4.0: Additional metrics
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
      iterations: solution.iterations,
      acceptedMoves,
      rejectedMoves,
      totalReheats,
      convergenceIteration,
      errorMessage: null,
    } as any);

    // Save final iteration
    await saveOptimizationIteration(
      optimizationId,
      solution.iterations,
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
        const [hours, minutes] = timeStr.split(':').map(Number);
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
        const sample = solution.state.schedule[0];
        console.log(`   📋 Sample entry:`, {
          classId: sample.classId,
          lecturers: sample.lecturers?.length,
          room: sample.room,
          day: sample.timeSlot?.day,
          startTime: sample.timeSlot?.startTime,
          sks: sample.sks,
        });
      }
      
      // Helper function to add duration to startTime
      const addDuration = (startTime: string, durationMinutes: number): string => {
        const [hours, minutes] = startTime.split(':').map(Number);
        const totalMinutes = hours * 60 + minutes + durationMinutes;
        const endHours = Math.floor(totalMinutes / 60);
        const endMinutes = totalMinutes % 60;
        return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
      };

      // Analyze entries before saving
      const emptyLecturerEntries = solution.state.schedule.filter(e => !e.lecturers || e.lecturers.length === 0 || !e.lecturers[0]);
      if (emptyLecturerEntries.length > 0) {
        console.warn(`⚠️  WARNING: ${emptyLecturerEntries.length} entries have empty lecturers!`);
        console.warn(`   Sample entries with empty lecturers:`);
        emptyLecturerEntries.slice(0, 3).forEach(e => {
          console.warn(`     - ${e.classId} (${e.className}): lecturers=[${e.lecturers?.join(', ') || 'EMPTY'}]`);
        });
      }

      const entries = solution.state.schedule.map((entry) => ({
        courseId: entry.classId,  // classId is the course code
        className: typeof entry.class === 'string' ? entry.class : entry.class?.[0] || '',  // Ensure string
        lecturerId: entry.lecturers?.[0] || '',  // Take first lecturer - CAN BE EMPTY!
        roomId: entry.room,
        day: mapDayToEnum(entry.timeSlot?.day || 'Monday'),
        startSlot: timeToSlot(entry.timeSlot?.startTime || '07:30'),
        duration: entry.sks || 3,
        startTime: entry.timeSlot?.startTime || '07:30',
        endTime: addDuration(entry.timeSlot?.startTime || '07:30', (entry.sks || 3) * 50),
      }));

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

    // Clear lock extension timer before completing
    clearInterval(lockExtensionInterval);
    console.log(`🔓 Cleared lock extension timer for job ${job.id}`);

    // Return result
    return {
      success: true,
      optimizationId,
      fitness: solution.fitness,
      hardViolations: solution.hardViolations,
      softViolations: solution.softViolations,
      iterations: solution.iterations,
      executionTime,
      schedule: solution.state.schedule,
      validationReport: saveResult.validationReport,
    };

  } catch (error) {
    console.error('\n❌ OPTIMIZATION FAILED:', error);
    
    // Cleanup resources
    try {
      await batchWriter.destroy();
      memoryProfiler.destroy();
    } catch (cleanupError) {
      console.error('Error during cleanup:', cleanupError);
    }
    
    // Update optimization result with error
    await updateOptimizationResult(optimizationId, {
      status: OptimizationStatus.FAILED,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    throw error;
  } finally {
    // Clear lock extension timer
    clearInterval(lockExtensionInterval);
    console.log(`🔓 Cleared lock extension timer for job ${job.id}`);
  }
}

/**
 * Create and start the optimization worker
 */
export function createOptimizationWorker() {
  console.log('🔄 Creating BullMQ optimization worker...');

  const worker = new Worker('optimization', processOptimizationJob, {
    connection,
    concurrency: 3, // Process one optimization at a time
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
      console.log(`📊 Job ${job.id} progress: ${progress.progress?.toFixed(2)}% (Iteration ${progress.iteration})`);
    }
  });

  worker.on('error', (err) => {
    console.error('Worker error:', err);
  });

  console.log('✅ Optimization worker started and listening for jobs');

  return worker;
}

export default createOptimizationWorker;
