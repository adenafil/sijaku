/**
 * Database client for Worker
 * Connects to database using Prisma via @sijaku/database package
 */

import { ScheduleEntry, OptimizationResult, OptimizationIteration, OptimizationStatus, OptimizationOperatorStat, OptimizationViolation, PrismaClient } from '@prisma/client';
import { getPrisma } from '@sijaku/database';

// Initialize Prisma client from shared package
let prismaInstance: PrismaClient | null = null;

async function getPrismaClient(): Promise<PrismaClient> {
  if (!prismaInstance) {
    prismaInstance = await getPrisma();
  }
  return prismaInstance;
}

/**
 * Save optimization iteration data
 * Uses upsert to handle duplicate iteration numbers
 */
export async function saveOptimizationIteration(
  optimizationId: string,
  iteration: number,
  cost: number,
  temperature: number | null,
  hardViolations: number,
  softViolations: number,
  tabuHits: number,
  moveType?: string
) {
  const prisma = await getPrismaClient();
  return prisma.optimizationIteration.upsert({
    where: {
      optimizationId_iteration: {
        optimizationId,
        iteration,
      },
    },
    update: {
      cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
      moveType: moveType || null,
    },
    create: {
      optimizationId,
      iteration,
      cost,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
      moveType: moveType || null,
    },
  });
}

/**
 * Update optimization result status
 */
export async function updateOptimizationResult(
  optimizationId: string,
  data: {
    status?: OptimizationStatus;
    initialCost?: number;
    finalCost?: number;
    improvement?: number;
    hardViolations?: number;
    softViolations?: number;
    executionTime?: number;
    iterations?: number;
    errorMessage?: string | null;
    appliedToSchedule?: boolean;
  }
) {
  const prisma = await getPrismaClient();
  return prisma.optimizationResult.update({
    where: { id: optimizationId },
    data,
  });
}

/**
 * Save schedule entries from optimization result
 * Note: courseId, lecturerId, roomId are codes (strings), not database UUIDs
 */
export async function saveScheduleEntries(
  optimizationId: string,
  entries: Array<{
    courseId: string;  // This is actually the course code
    lecturerId: string; // This is actually the lecturer code
    roomId: string;     // This is actually the room code
    day: string;
    startSlot: number;
    duration: number;
    startTime?: string;  // Format: "07:30"
    endTime?: string;    // Format: "09:10"
  }>
) {
  const prisma = await getPrismaClient();
  
  // First delete existing optimized schedules if any
  await prisma.scheduleEntry.deleteMany({
    where: { 
      isOptimized: true,
      optimizationId,
    },
  });

  // Lookup IDs from codes
  const courseCodes = [...new Set(entries.map(e => e.courseId))];
  const lecturerCodes = [...new Set(entries.map(e => e.lecturerId))];
  const roomCodes = [...new Set(entries.map(e => e.roomId))];

  const [courses, lecturers, rooms] = await Promise.all([
    prisma.course.findMany({
      where: { code: { in: courseCodes } },
      select: { id: true, code: true }
    }),
    prisma.lecturer.findMany({
      where: { code: { in: lecturerCodes } },
      select: { id: true, code: true }
    }),
    prisma.room.findMany({
      where: { code: { in: roomCodes } },
      select: { id: true, code: true }
    }),
  ]);

  // Create lookup maps
  const courseMap = new Map(courses.map(c => [c.code, c.id]));
  const lecturerMap = new Map(lecturers.map(l => [l.code, l.id]));
  const roomMap = new Map(rooms.map(r => [r.code, r.id]));

  // Filter out entries that don't have valid IDs
  const validEntries = entries.filter(entry => {
    const hasCourse = courseMap.has(entry.courseId);
    const hasLecturer = lecturerMap.has(entry.lecturerId);
    const hasRoom = roomMap.has(entry.roomId);
    
    if (!hasCourse) console.warn(`⚠️  Course not found: ${entry.courseId}`);
    if (!hasLecturer) console.warn(`⚠️  Lecturer not found: ${entry.lecturerId}`);
    if (!hasRoom) console.warn(`⚠️  Room not found: ${entry.roomId}`);
    
    return hasCourse && hasLecturer && hasRoom;
  });

  console.log(`📊 Valid entries to save: ${validEntries.length}/${entries.length}`);

  // Create new schedule entries with proper UUIDs
  return prisma.scheduleEntry.createMany({
    data: validEntries.map((entry) => ({
      courseId: courseMap.get(entry.courseId)!,
      lecturerId: lecturerMap.get(entry.lecturerId)!,
      roomId: roomMap.get(entry.roomId)!,
      day: entry.day as any,
      startSlot: entry.startSlot,
      duration: entry.duration,
      startTime: entry.startTime,
      endTime: entry.endTime,
      isOptimized: true,
      isManualEdit: false,
      optimizationId,
    })),
    skipDuplicates: true,
  });
}

/**
 * Get all data needed for optimization
 */
export async function getOptimizationData() {
  const prisma = await getPrismaClient();
  
  const [courses, lecturers, rooms, programStudis] = await Promise.all([
    prisma.course.findMany({
      include: {
        prodi: true,
        lecturers: {
          include: {
            lecturer: {
              include: {
                researchDays: true,
                preferredTimes: true,
              },
            },
          },
        },
        rooms: {
          include: {
            room: true,
          },
        },
      },
    }),
    prisma.lecturer.findMany({
      include: {
        prodi: true,
        researchDays: true,
        preferredTimes: true,
        courses: {
          include: {
            course: true,
          },
        },
      },
    }),
    prisma.room.findMany({
      include: {
        courses: {
          include: {
            course: true,
          },
        },
      },
    }),
    prisma.programStudi.findMany(),
  ]);

  return {
    courses,
    lecturers,
    rooms,
    programStudis,
  };
}

/**
 * Get optimization result by ID
 */
export async function getOptimizationResult(optimizationId: string) {
  const prisma = await getPrismaClient();
  return prisma.optimizationResult.findUnique({
    where: { id: optimizationId },
  });
}

// Export prisma instance getter for advanced use cases
export { getPrismaClient as getPrisma };

/**
 * Save operator statistics for an optimization run
 */
export async function saveOperatorStats(
  optimizationId: string,
  operatorStats: Record<
    string,
    {
      attempts: number;
      improvements: number;
      accepted: number;
      successRate: number;
    }
  >
) {
  const prisma = await getPrismaClient();
  
  // Delete existing stats for this optimization
  await prisma.optimizationOperatorStat.deleteMany({
    where: { optimizationId },
  });

  // Insert new stats
  const statsData = Object.entries(operatorStats).map(([operatorName, stats]) => ({
    optimizationId,
    operatorName,
    attempts: stats.attempts,
    improvements: stats.improvements,
    accepted: stats.accepted,
    successRate: stats.successRate,
  }));

  await prisma.optimizationOperatorStat.createMany({
    data: statsData,
  });

  console.log(`💾 Saved ${statsData.length} operator statistics`);
}

/**
 * Save constraint violations for an optimization run
 */
export async function saveViolations(
  optimizationId: string,
  violations: Array<{
    constraintType: 'hard' | 'soft';
    constraintName: string;
    description?: string;
    penalty: number;
  }>
) {
  const prisma = await getPrismaClient();
  
  // Delete existing violations for this optimization
  await prisma.optimizationViolation.deleteMany({
    where: { optimizationId },
  });

  // Insert new violations
  const violationsData = violations.map((v) => ({
    optimizationId,
    constraintType: v.constraintType,
    constraintName: v.constraintName,
    description: v.description,
    penalty: v.penalty,
  }));

  await prisma.optimizationViolation.createMany({
    data: violationsData,
  });

  console.log(`💾 Saved ${violationsData.length} violations`);
}

// Synchronous proxy for compatibility with existing code
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(target, prop, receiver) {
    if (!prismaInstance) {
      throw new Error(
        'Prisma client not initialized. Call getPrisma() first or ensure async operations complete before accessing prisma.'
      );
    }
    return Reflect.get(prismaInstance, prop, receiver);
  },
});
