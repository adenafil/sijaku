/**
 * Data Retention Policy
 * 
 * Manages cleanup of old optimization data based on retention rules:
 * - Keep detailed iteration data for 7 days
 * - Keep optimization results for 30 days
 * - Archive before deletion (future feature)
 * - Run cleanup daily via cron job
 */

import { Logger } from '@nestjs/common';
import { PrismaClient, OptimizationStatus } from '@sijaku/database';

export interface RetentionConfig {
  iterationRetentionDays: number
  resultRetentionDays: number
  dryRun: boolean
  batchSize: number
}

export interface CleanupResult {
  iterationsDeleted: number
  resultsDeleted: number
  backupsDeleted: number
  jobsDeleted: number
  errors: string[]
  duration: number
}

export class DataRetentionManager {
  private readonly logger = new Logger(DataRetentionManager.name)
  private config: RetentionConfig

  constructor(
    private prisma: PrismaClient,
    config: Partial<RetentionConfig> = {}
  ) {
    this.config = {
      iterationRetentionDays: config.iterationRetentionDays || 7,
      resultRetentionDays: config.resultRetentionDays || 30,
      dryRun: config.dryRun || false,
      batchSize: config.batchSize || 1000,
    }
  }

  /**
   * Execute cleanup based on retention policy
   */
  async cleanup(): Promise<CleanupResult> {
    const startTime = Date.now()
    const result: CleanupResult = {
      iterationsDeleted: 0,
      resultsDeleted: 0,
      backupsDeleted: 0,
      jobsDeleted: 0,
      errors: [],
      duration: 0,
    }

    this.logger.log('Starting data retention cleanup...')
    this.logger.log(`Configuration: ${JSON.stringify(this.config, null, 2)}`)

    try {
      // 1. Clean up old iterations (keep 7 days)
      await this.cleanupIterations(result)

      // 2. Clean up old completed/failed results (keep 30 days)
      await this.cleanupResults(result)

      // 3. Clean up old backups
      await this.cleanupBackups(result)

      // 4. Clean up old jobs
      await this.cleanupJobs(result)

    } catch (error) {
      result.errors.push(`Cleanup failed: ${error}`)
      this.logger.error(
        `Cleanup error: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      )
    }

    result.duration = Date.now() - startTime

    this.logger.log('Cleanup completed:')
    this.logger.log(`Iterations deleted: ${result.iterationsDeleted}`)
    this.logger.log(`Results deleted: ${result.resultsDeleted}`)
    this.logger.log(`Backups deleted: ${result.backupsDeleted}`)
    this.logger.log(`Jobs deleted: ${result.jobsDeleted}`)
    this.logger.log(`Errors: ${result.errors.length}`)
    this.logger.log(`Duration: ${result.duration}ms`)

    return result
  }

  /**
   * Clean up old iteration data
   * Keep detailed data for 7 days, then delete
   */
  private async cleanupIterations(result: CleanupResult): Promise<void> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - this.config.iterationRetentionDays)

    this.logger.log(`Deleting iterations older than ${cutoffDate.toISOString()}`)

    if (this.config.dryRun) {
      const count = await this.prisma.optimizationIteration.count({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
        },
      })
      this.logger.log(`[DRY RUN] Would delete ${count} iterations`)
      result.iterationsDeleted = count
      return
    }

    // Delete in batches to avoid locking
    let deleted = 0
    let batchDeleted = 0

    do {
      // Get IDs to delete (batch)
      const iterations = await this.prisma.optimizationIteration.findMany({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
        },
        select: { id: true },
        take: this.config.batchSize,
      })

      if (iterations.length === 0) break

      // Delete batch
      const deleteResult = await this.prisma.optimizationIteration.deleteMany({
        where: {
          id: {
            in: iterations.map(i => i.id),
          },
        },
      })

      batchDeleted = deleteResult.count
      deleted += batchDeleted

      this.logger.log(`Deleted batch of ${batchDeleted} iterations (total: ${deleted})`)

    } while (batchDeleted === this.config.batchSize)

    result.iterationsDeleted = deleted
  }

  /**
   * Clean up old optimization results
   * Keep results for 30 days, then delete
   */
  private async cleanupResults(result: CleanupResult): Promise<void> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - this.config.resultRetentionDays)

    this.logger.log(`Deleting results older than ${cutoffDate.toISOString()}`)

    // Only delete completed, failed, or cancelled results
    // Keep running results regardless of age
    const where = {
      createdAt: {
        lt: cutoffDate,
      },
      status: {
        in: [OptimizationStatus.COMPLETED, OptimizationStatus.FAILED, OptimizationStatus.CANCELLED],
      },
    }

    if (this.config.dryRun) {
      const count = await this.prisma.optimizationResult.count({ where })
      this.logger.log(`[DRY RUN] Would delete ${count} results`)
      result.resultsDeleted = count
      return
    }

    // Delete in batches
    let deleted = 0
    let batchDeleted = 0

    do {
      const results = await this.prisma.optimizationResult.findMany({
        where,
        select: { id: true },
        take: this.config.batchSize,
      })

      if (results.length === 0) break

      const deleteResult = await this.prisma.optimizationResult.deleteMany({
        where: {
          id: {
            in: results.map(r => r.id),
          },
        },
      })

      batchDeleted = deleteResult.count
      deleted += batchDeleted

      this.logger.log(`Deleted batch of ${batchDeleted} results (total: ${deleted})`)

    } while (batchDeleted === this.config.batchSize)

    result.resultsDeleted = deleted
  }

  /**
   * Clean up old schedule backups
   * Keep backups for same duration as results
   */
  private async cleanupBackups(result: CleanupResult): Promise<void> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - this.config.resultRetentionDays)

    this.logger.log(`Deleting backups older than ${cutoffDate.toISOString()}`)

    if (this.config.dryRun) {
      const count = await this.prisma.scheduleBackup.count({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
        },
      })
      this.logger.log(`[DRY RUN] Would delete ${count} backups`)
      result.backupsDeleted = count
      return
    }

    const deleteResult = await this.prisma.scheduleBackup.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
      },
    })

    result.backupsDeleted = deleteResult.count
    this.logger.log(`Deleted ${deleteResult.count} backups`)
  }

  /**
   * Clean up old completed/failed jobs
   */
  private async cleanupJobs(result: CleanupResult): Promise<void> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - this.config.resultRetentionDays)

    this.logger.log(`Deleting jobs older than ${cutoffDate.toISOString()}`)

    if (this.config.dryRun) {
      const count = await this.prisma.optimizationJob.count({
        where: {
          createdAt: {
            lt: cutoffDate,
          },
          status: {
            in: ['COMPLETED', 'FAILED', 'CANCELLED'],
          },
        },
      })
      this.logger.log(`[DRY RUN] Would delete ${count} jobs`)
      result.jobsDeleted = count
      return
    }

    const deleteResult = await this.prisma.optimizationJob.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate,
        },
        status: {
          in: ['COMPLETED', 'FAILED', 'CANCELLED'],
        },
      },
    })

    result.jobsDeleted = deleteResult.count
    this.logger.log(`Deleted ${deleteResult.count} jobs`)
  }

  /**
   * Get cleanup statistics without deleting
   */
  async getStats(): Promise<{
    totalIterations: number
    iterationsToDelete: number
    totalResults: number
    resultsToDelete: number
    totalBackups: number
    backupsToDelete: number
  }> {
    const iterationCutoff = new Date()
    iterationCutoff.setDate(iterationCutoff.getDate() - this.config.iterationRetentionDays)

    const resultCutoff = new Date()
    resultCutoff.setDate(resultCutoff.getDate() - this.config.resultRetentionDays)

    const [
      totalIterations,
      iterationsToDelete,
      totalResults,
      resultsToDelete,
      totalBackups,
      backupsToDelete,
    ] = await Promise.all([
      this.prisma.optimizationIteration.count(),
      this.prisma.optimizationIteration.count({
        where: { createdAt: { lt: iterationCutoff } },
      }),
      this.prisma.optimizationResult.count(),
      this.prisma.optimizationResult.count({
        where: {
          createdAt: { lt: resultCutoff },
          status: {
            in: [OptimizationStatus.COMPLETED, OptimizationStatus.FAILED, OptimizationStatus.CANCELLED],
          },
        },
      }),
      this.prisma.scheduleBackup.count(),
      this.prisma.scheduleBackup.count({
        where: { createdAt: { lt: resultCutoff } },
      }),
    ])

    return {
      totalIterations,
      iterationsToDelete,
      totalResults,
      resultsToDelete,
      totalBackups,
      backupsToDelete,
    }
  }
}
