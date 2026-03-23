import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { prisma } from '@sijaku/database';
import { AlgorithmType, OptimizationStatus } from '@prisma/client';
import Redis from 'ioredis';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  ApplyOptimizationDto,
  OptimizationProgressDto,
} from './dto/optimization.dto';

// Redis client for real-time progress access
const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379', 10),
});

/**
 * Helper function to convert slot number to time
 * Slot 1 = 07:30, each slot = 50 minutes
 */
function slotToTime(slot: number): string {
  const firstSlotMinutes = 7 * 60 + 30; // 07:30 in minutes
  const slotDuration = 50; // 50 minutes per slot
  const totalMinutes = firstSlotMinutes + (slot - 1) * slotDuration;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

/**
 * Helper function to add time (in format HH:MM) with duration in minutes
 */
function addTime(startTime: string, durationMinutes: number): string {
  const [hours, minutes] = startTime.split(':').map(Number);
  const totalMinutes = hours * 60 + minutes + durationMinutes;

  const endHours = Math.floor(totalMinutes / 60);
  const endMinutes = totalMinutes % 60;

  return `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
}

/**
 * Convert DayOfWeek enum to readable day name
 */
function dayToReadable(day: string): string {
  const dayMap: Record<string, string> = {
    'MONDAY': 'Senin',
    'TUESDAY': 'Selasa',
    'WEDNESDAY': 'Rabu',
    'THURSDAY': 'Kamis',
    'FRIDAY': 'Jumat',
    'SATURDAY': 'Sabtu',
    'SUNDAY': 'Minggu',
  };
  return dayMap[day] || day;
}

@Injectable()
export class OptimizationService {
  constructor(
    @InjectQueue('optimization') private readonly optimizationQueue: Queue,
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
    // Create optimization result record
    const optimizationResult = await prisma.optimizationResult.create({
      data: {
        name: data.name,
        algorithmType: data.algorithmType,
        parameters: (data.parameters || {}) as any,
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
        parameters: data.parameters,
        clearExisting: data.clearExisting ?? true,
      },
      {
        jobId: optimizationResult.id,
        attempts: 1,
        removeOnComplete: false,
        removeOnFail: false,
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
      const redisData = await redisClient.get(`optimization:progress:${optimizationId}`);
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
    const currentIteration = redisProgress?.iteration ?? latestIteration?.iteration ?? 0;
    const currentCost = redisProgress?.cost ?? latestIteration?.cost ?? result.initialCost ?? 0;
    const bestCost = redisProgress?.bestCost ?? latestIteration?.bestCost ?? undefined;
    const temperature = redisProgress?.temperature ?? latestIteration?.temperature ?? undefined;
    const hardViolations = redisProgress?.hardViolations ?? latestIteration?.hardViolations ?? result.hardViolations ?? 0;
    const softViolations = redisProgress?.softViolations ?? latestIteration?.softViolations ?? result.softViolations ?? 0;
    // v2.4.0: tabuHits is count of rejections, tabuSize is current list size
    const tabuHits = redisProgress?.tabuHits ?? latestIteration?.tabuHits ?? 0;
    const tabuSize = redisProgress?.tabuSize ?? latestIteration?.tabuSize ?? latestIteration?.tabuListSize ?? 0;

    const progress = Math.min((currentIteration / totalIterations) * 100, 100);

    // Calculate elapsed time
    const elapsedTime =
      result.executionTime ||
      (redisProgress?.timestamp
        ? redisProgress.timestamp - new Date(result.createdAt).getTime()
        : latestIteration
          ? new Date(latestIteration.createdAt).getTime() - new Date(result.createdAt).getTime()
          : Date.now() - new Date(result.createdAt).getTime());

    // Estimate time remaining
    const estimatedTimeRemaining =
      progress > 0 && progress < 100
        ? (elapsedTime / progress) * (100 - progress)
        : 0;

    // v2.4.0: Calculate additional metrics
    const bestCostValue = bestCost ? Number(bestCost) : Number(currentCost);
    const initialCostValue = redisProgress?.initialCost ??
      (result.initialCost ? Number(result.initialCost) :
        (Number(currentCost) > bestCostValue ? Number(currentCost) : bestCostValue * 1.1));
    const improvementValue = redisProgress?.improvement ??
      ((Number(initialCostValue) > 0 && bestCostValue > 0) ?
        ((Number(initialCostValue) - bestCostValue) / Number(initialCostValue)) * 100 : 0);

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
      status:
        jobState === 'completed'
          ? OptimizationStatus.COMPLETED
          : jobState === 'failed'
            ? OptimizationStatus.FAILED
            : jobState === 'waiting' || jobState === 'active'
              ? OptimizationStatus.RUNNING
              : result.status,
      elapsedTime,
      estimatedTimeRemaining,
      // v2.4.0: Additional real-time metrics
      initialCost: Number(initialCostValue),
      improvement: Number(improvementValue),
      acceptedMoves: redisProgress?.acceptedMoves ?? result.acceptedMoves ?? undefined,
      rejectedMoves: redisProgress?.rejectedMoves ?? result.rejectedMoves ?? undefined,
      totalReheats: redisProgress?.totalReheats ?? result.totalReheats ?? 0,
      convergenceIteration: redisProgress?.convergenceIteration ?? undefined,
      stagnationCount: redisProgress?.stagnationCount ?? undefined,
      phase: redisProgress?.phase ?? undefined,
    };
  }

  /**
   * Cancel running optimization
   */
  async cancelOptimization(id: string) {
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
      data: { status: OptimizationStatus.CANCELLED },
    });

    // Try to remove the job from queue (non-critical — may fail if locked by worker)
    try {
      const job = await this.optimizationQueue.getJob(id);
      if (job) {
        await job.remove();
      }
    } catch {
      // Job is locked by the worker — that's OK, the worker will detect the Redis cancel flag
      console.log(`[Cancel] Job ${id} is locked by worker, cancellation flag set in Redis`);
    }

    return {
      message: 'Optimization cancelled successfully',
      optimization: updated,
    };
  }

  /**
   * Apply optimization result to schedule
   */
  async applyToSchedule(id: string, data: ApplyOptimizationDto) {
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

    return {
      message: 'Optimization applied to schedule successfully',
      optimization: updated,
      entriesCreated: scheduleEntries.length,
    };
  }

  /**
   * Delete optimization result
   */
  async remove(id: string) {
    const result = await this.findOne(id);

    // Remove associated schedule entries if applied
    if (result.appliedToSchedule) {
      await prisma.scheduleEntry.deleteMany({
        where: { optimizationId: id },
      });
    }

    // Remove job from queue if exists
    const job = await this.optimizationQueue.getJob(id);
    if (job) {
      await job.remove();
    }

    // Delete optimization iterations
    await prisma.optimizationIteration.deleteMany({
      where: { optimizationId: id },
    });

    // Delete optimization result
    return prisma.optimizationResult.delete({ where: { id } });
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
  async retryFailed(id: string) {
    const job = await this.optimizationQueue.getJob(id);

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
      operatorStats: result.operatorStats?.map((stat) => ({
        operatorName: stat.operatorName,
        attempts: stat.attempts,
        improvements: stat.improvements,
        accepted: stat.accepted,
        successRate: Number(stat.successRate),
      })) || [],
      violations: {
        hard: result.violations
          ?.filter((v) => v.constraintType === 'hard')
          .map((v) => ({
            constraintName: v.constraintName,
            description: v.description,
            penalty: Number(v.penalty),
          })) || [],
        soft: result.violations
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
          const endTime = addTime(startTime, entry.duration * 50);

          return {
            id: entry.id,
            course: entry.course
              ? {
                  id: entry.course.id,
                  code: entry.course.code,
                  name: entry.course.name,
                  kelas: entry.course.kelas,
                  prodi: entry.course.prodi,
                  lecturers: entry.course.lecturers?.map((cl: { lecturer: { id: string; code: string; name: string } }) => ({
                    id: cl.lecturer.id,
                    code: cl.lecturer.code,
                    name: cl.lecturer.name,
                  })),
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
      const improvement = initialCost > 0 ? ((initialCost - finalCost) / initialCost) * 100 : 0;
      const hardViolations = lastPoint?.hardViolations ?? 0;
      const softViolations = lastPoint?.softViolations ?? 0;
      const totalIterations = lastPoint?.iteration ?? 0;
      const acceptedMoves = history.filter((h: any) => h.accepted === true).length;
      const rejectedMoves = history.filter((h: any) => h.accepted === false).length;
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
