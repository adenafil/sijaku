/**
 * Data Retention Service
 * 
 * Provides scheduled cleanup tasks and API endpoints for managing
 * data retention policies.
 */

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@/database/prisma.service';
import { DataRetentionManager, CleanupResult } from './data-retention.manager';

@Injectable()
export class DataRetentionService {
  private readonly logger = new Logger(DataRetentionService.name);
  private isRunning = false;

  constructor(private prisma: PrismaService) {}

  /**
   * Run daily cleanup at 2 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async runDailyCleanup(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Cleanup already running, skipping scheduled run');
      return;
    }

    this.logger.log('🕐 Starting scheduled data retention cleanup...');
    
    try {
      await this.cleanup();
    } catch (error) {
      this.logger.error('Scheduled cleanup failed:', error);
    }
  }

  /**
   * Execute cleanup
   */
  async cleanup(dryRun = false): Promise<CleanupResult> {
    if (this.isRunning) {
      throw new Error('Cleanup already in progress');
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      const manager = new DataRetentionManager(this.prisma, {
        iterationRetentionDays: 7,
        resultRetentionDays: 30,
        dryRun,
        batchSize: 1000,
      });

      const result = await manager.cleanup();
      
      const duration = Date.now() - startTime;
      this.logger.log(`✅ Cleanup completed in ${duration}ms`);
      
      return result;
    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Get cleanup statistics
   */
  async getStats(): Promise<{
    totalIterations: number
    iterationsToDelete: number
    totalResults: number
    resultsToDelete: number
    totalBackups: number
    backupsToDelete: number
    isRunning: boolean
  }> {
    const manager = new DataRetentionManager(this.prisma);
    const stats = await manager.getStats();
    
    return {
      ...stats,
      isRunning: this.isRunning,
    };
  }

  /**
   * Check if cleanup is currently running
   */
  getIsRunning(): boolean {
    return this.isRunning;
  }
}
