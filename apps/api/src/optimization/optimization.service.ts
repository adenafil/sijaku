import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { prisma } from '@sijaku/database';
import { AlgorithmType, OptimizationStatus } from '@prisma/client';
import {
  RunOptimizationDto,
  OptimizationFiltersDto,
  ApplyOptimizationDto,
  OptimizationProgressDto,
} from './dto/optimization.dto';

@Injectable()
export class OptimizationService {
  constructor(
    @InjectQueue('optimization') private readonly optimizationQueue: Queue,
  ) {}

  /**
   * Get all optimization results with optional filters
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

    return prisma.optimizationResult.findMany({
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
    });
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
        scheduleEntries: {
          include: {
            course: {
              select: {
                id: true,
                code: true,
                name: true,
                kelas: true,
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
   */
  async getProgress(optimizationId: string): Promise<OptimizationProgressDto> {
    const result = await this.findOne(optimizationId);

    // Get latest iteration data
    const latestIteration = await prisma.optimizationIteration.findFirst({
      where: { optimizationId },
      orderBy: { iteration: 'desc' },
    });

    // Get job state from queue
    const job = await this.optimizationQueue.getJob(optimizationId);
    const jobState = job ? await job.getState() : 'unknown';

    // Calculate progress
    const totalIterations = (result.parameters as any)?.maxIterations || 20000;
    const currentIteration = latestIteration?.iteration || 0;
    const progress = Math.min((currentIteration / totalIterations) * 100, 100);

    // Calculate elapsed time
    const elapsedTime =
      result.executionTime ||
      (latestIteration
        ? new Date(latestIteration.createdAt).getTime() -
          new Date(result.createdAt).getTime()
        : 0);

    // Estimate time remaining
    const estimatedTimeRemaining =
      progress > 0 && progress < 100
        ? (elapsedTime / progress) * (100 - progress)
        : 0;

    return {
      iteration: currentIteration,
      totalIterations,
      cost: latestIteration
        ? Number(latestIteration.cost)
        : Number(result.initialCost) || 0,
      temperature: latestIteration?.temperature
        ? Number(latestIteration.temperature)
        : undefined,
      hardViolations: latestIteration?.hardViolations || result.hardViolations,
      softViolations: latestIteration?.softViolations || result.softViolations,
      tabuHits: latestIteration?.tabuHits || undefined,
      progress,
      status:
        jobState === 'completed'
          ? OptimizationStatus.COMPLETED
          : jobState === 'failed'
            ? OptimizationStatus.FAILED
            : jobState === 'waiting'
              ? OptimizationStatus.RUNNING
              : result.status,
      elapsedTime,
      estimatedTimeRemaining,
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

    // Remove job from queue
    const job = await this.optimizationQueue.getJob(id);
    if (job) {
      await job.remove();
    }

    // Update status
    const updated = await prisma.optimizationResult.update({
      where: { id },
      data: { status: OptimizationStatus.CANCELLED },
    });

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
}
