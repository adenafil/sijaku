/**
 * Database client for Worker
 * Connects to database using Prisma via @sijaku/database package
 */

import { ScheduleEntry, OptimizationResult, OptimizationIteration, OptimizationStatus, PrismaClient } from '@prisma/client';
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
  return prisma.optimizationIteration.create({
    data: {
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
 */
export async function saveScheduleEntries(
  optimizationId: string,
  entries: Array<{
    courseId: string;
    lecturerId: string;
    roomId: string;
    day: string;
    startSlot: number;
    duration: number;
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

  // Create new schedule entries
  return prisma.scheduleEntry.createMany({
    data: entries.map((entry) => ({
      courseId: entry.courseId,
      lecturerId: entry.lecturerId,
      roomId: entry.roomId,
      day: entry.day as any,
      startSlot: entry.startSlot,
      duration: entry.duration,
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
