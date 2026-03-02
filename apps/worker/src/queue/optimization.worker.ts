/**
 * BullMQ Worker for Optimization Jobs
 * Processes optimization jobs from the queue
 */

import { Worker, Job } from 'bullmq';
import { SimulatedAnnealing } from 'timetable-sa';
import type { SAConfig, Constraint, MoveGenerator } from 'timetable-sa';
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
} from '../database/index.js';
import { OptimizationStatus } from '@prisma/client';

// Redis connection
const connection = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
};

/**
 * Progress callback function for Simulated Annealing
 */
async function onProgress(
  job: Job,
  iteration: number,
  cost: number,
  temperature: number,
  hardViolations: number,
  softViolations: number,
  tabuHits: number
) {
  const progress = Math.min((iteration / 20000) * 100, 100);

  // Update job progress
  await job.updateProgress({
    iteration,
    cost,
    temperature,
    hardViolations,
    softViolations,
    tabuHits,
    progress,
  });

  // Save iteration data to database every 100 iterations
  if (iteration % 100 === 0) {
    await saveOptimizationIteration(
      job.id!,
      iteration,
      cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits
    );
  }
}

/**
 * Transform courses data for optimization
 */
function transformCoursesData(courses: any[]) {
  return courses.map((course) => ({
    id: course.id,
    code: course.code,
    name: course.name,
    sks: course.sks,
    kelas: course.kelas,
    prodiId: course.prodiId,
    prodiCode: course.prodi.code,
    jenis: course.jenis,
    peserta: course.peserta,
    classType: course.classType,
    shouldOnTheLab: course.shouldOnTheLab,
    lecturers: course.lecturers.map((cl: any) => ({
      id: cl.lecturer.id,
      code: cl.lecturer.code,
      name: cl.lecturer.name,
      lecturerType: cl.lecturerType,
    })),
    preferredRooms: course.rooms.map((cr: any) => ({
      id: cr.room.id,
      code: cr.room.code,
      priority: cr.priority,
    })),
  }));
}

/**
 * Transform rooms data for optimization
 */
function transformRoomsData(rooms: any[]) {
  return rooms.map((room) => ({
    id: room.id,
    code: room.code,
    name: room.name,
    type: room.type,
    capacity: room.capacity,
    isActive: room.isActive,
  }));
}

/**
 * Transform lecturers data for optimization
 */
function transformLecturersData(lecturers: any[]) {
  return lecturers.map((lecturer) => ({
    id: lecturer.id,
    code: lecturer.code,
    name: lecturer.name,
    prodiId: lecturer.prodiId,
    transitTime: lecturer.transitTime,
    maxDailyPeriods: lecturer.maxDailyPeriods,
    preferredRoom: lecturer.preferredRoom,
    researchDays: lecturer.researchDays.map((rd: any) => rd.day),
    preferredTimes: lecturer.preferredTimes.map((pt: any) => ({
      day: pt.day,
      startSlot: pt.startSlot,
      endSlot: pt.endSlot,
      preferenceLevel: pt.preferenceLevel,
    })),
  }));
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

  try {
    // Get optimization data from database
    console.log('📂 Loading optimization data from database...');
    const data = await getOptimizationData();

    // Transform data
    const optimizationData = {
      classes: transformCoursesData(data.courses),
      lecturers: transformLecturersData(data.lecturers),
      rooms: transformRoomsData(data.rooms),
    };

    console.log(`✅ Data loaded: ${optimizationData.classes.length} courses, ${optimizationData.lecturers.length} lecturers, ${optimizationData.rooms.length} rooms`);

    // Generate initial solution
    console.log('\n🏗️  Generating initial timetable...');
    const initialState = generateInitialSolution(optimizationData, { randomize: true });
    console.log(`✅ Initial timetable generated!`);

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
      // Progress callback
      onProgress: async (iteration, cost, temperature, state, stats) => {
        await onProgress(
          job,
          iteration,
          cost,
          temperature,
          stats.hardViolations,
          stats.softViolations,
          stats.tabuHits || 0
        );
      },
    };

    // Run optimization
    console.log('\n⚙️  Running optimization...');
    const solver = new SimulatedAnnealing(initialState, constraints, moveGenerators, config);
    const solution = solver.solve();
    const executionTime = Date.now() - startTime;

    console.log('\n✨ OPTIMIZATION COMPLETE!');
    console.log(`   Final fitness: ${solution.fitness.toFixed(2)}`);
    console.log(`   Hard violations: ${solution.hardViolations}`);
    console.log(`   Soft violations: ${solution.softViolations}`);
    console.log(`   Total iterations: ${solution.iterations}`);
    console.log(`   Execution time: ${(executionTime / 1000).toFixed(2)}s`);

    // Update optimization result
    const initialCost = solution.violations.length > 0 
      ? solution.fitness + solution.violations.reduce((sum, v) => sum + v.penalty, 0)
      : solution.fitness;
    
    const improvement = initialCost > 0 
      ? ((initialCost - solution.fitness) / initialCost) * 100 
      : 0;

    await updateOptimizationResult(optimizationId, {
      status: OptimizationStatus.COMPLETED,
      initialCost,
      finalCost: solution.fitness,
      improvement,
      hardViolations: solution.hardViolations,
      softViolations: solution.softViolations,
      executionTime,
      iterations: solution.iterations,
      errorMessage: null,
    });

    // Save final iteration
    await saveOptimizationIteration(
      optimizationId,
      solution.iterations,
      solution.fitness,
      solution.finalTemperature,
      solution.hardViolations,
      solution.softViolations,
      0
    );

    // Save schedule entries if clearExisting is true
    if (clearExisting !== false) {
      console.log('\n💾 Saving schedule entries to database...');
      const entries = solution.state.schedule.map((entry) => ({
        courseId: entry.courseId,
        lecturerId: entry.lecturerId,
        roomId: entry.roomId,
        day: entry.day,
        startSlot: entry.startSlot,
        duration: entry.duration,
      }));

      await saveScheduleEntries(optimizationId, entries);
      console.log(`✅ Saved ${entries.length} schedule entries`);
    }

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
    };

  } catch (error) {
    console.error('\n❌ OPTIMIZATION FAILED:', error);
    
    // Update optimization result with error
    await updateOptimizationResult(optimizationId, {
      status: OptimizationStatus.FAILED,
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    });

    throw error;
  }
}

/**
 * Create and start the optimization worker
 */
export function createOptimizationWorker() {
  console.log('🔄 Creating BullMQ optimization worker...');

  const worker = new Worker('optimization', processOptimizationJob, {
    connection,
    concurrency: 1, // Process one optimization at a time
    limiter: {
      max: 1,
      duration: 1000,
    },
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
