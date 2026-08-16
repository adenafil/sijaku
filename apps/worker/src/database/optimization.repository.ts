import { OptimizationStatus, Prisma } from '@sijaku/database';
import { getPrismaClient } from './client.js';
import {
  summarizeOptimizationMasterData,
  type OptimizationMasterDataSummary,
} from './optimization-master-data.js';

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
  bestCost?: number, // v2.4.0: Best cost achieved so far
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
      bestCost: bestCost ?? null,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
    },
    create: {
      optimizationId,
      iteration,
      cost,
      bestCost: bestCost ?? null,
      temperature,
      hardViolations,
      softViolations,
      tabuHits,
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
    failureCode?: string | null;
    failureDetails?: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;
    unplacedCount?: number;
  },
) {
  const prisma = await getPrismaClient();
  return prisma.optimizationResult.update({
    where: { id: optimizationId },
    data,
  });
}
/**
 * Get all data needed for optimization
 */
export async function getOptimizationData(versionId?: string) {
  const prisma = await getPrismaClient();

  const [courses, lecturers, rooms, programStudis] = await Promise.all([
    prisma.course.findMany({
      where: versionId ? { versionId } : undefined,
      include: {
        courseClasses: {
          include: {
            prodi: true,
          },
          orderBy: {
            sortOrder: 'asc',
          },
        },
        lecturers: {
          include: {
            lecturer: {
              include: {
                unavailabilities: true,
              },
            },
          },
        },
        rooms: {
          select: {
            room: true,
          },
        },
      },
    }),
    prisma.lecturer.findMany({
      where: versionId ? { versionId } : undefined,
      include: {
        prodi: true,
        unavailabilities: true,
        courses: {
          include: {
            course: true,
          },
        },
      },
    }),
    prisma.room.findMany({
      where: versionId ? { versionId } : undefined,
      include: {
        courses: {
          select: {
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

export async function getOptimizationMasterDataCounts(
  versionId?: string,
): Promise<OptimizationMasterDataSummary> {
  const prisma = await getPrismaClient();

  const [courses, lecturers, rooms, courseLecturers, courseRooms] =
    await Promise.all([
      prisma.course.count({ where: versionId ? { versionId } : undefined }),
      prisma.lecturer.count({ where: versionId ? { versionId } : undefined }),
      prisma.room.count({ where: versionId ? { versionId } : undefined }),
      prisma.courseLecturer.count({
        where: versionId ? { course: { versionId } } : undefined,
      }),
      prisma.courseRoom.count({
        where: versionId ? { course: { versionId } } : undefined,
      }),
    ]);

  return {
    courses,
    lecturers,
    rooms,
    courseLecturers,
    courseRooms,
  };
}

export { summarizeOptimizationMasterData };

/**
 * Get optimization result by ID
 */
export async function getOptimizationResult(optimizationId: string) {
  const prisma = await getPrismaClient();
  return prisma.optimizationResult.findUnique({
    where: { id: optimizationId },
  });
}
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
  >,
) {
  const prisma = await getPrismaClient();

  // Delete existing stats for this optimization
  await prisma.optimizationOperatorStat.deleteMany({
    where: { optimizationId },
  });

  // Insert new stats
  const statsData = Object.entries(operatorStats).map(
    ([operatorName, stats]) => ({
      optimizationId,
      operatorName,
      attempts: stats.attempts,
      improvements: stats.improvements,
      accepted: stats.accepted,
      successRate: stats.successRate,
    }),
  );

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
  }>,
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
