import { Injectable } from '@nestjs/common';
import { prisma } from '@sijaku/database';
import { OptimizationStatus } from '@sijaku/database';
import * as os from 'os';
import {
  SystemMetricsDto,
  OptimizationHistoryDto,
} from './dto/monitor.dto';

@Injectable()
export class MonitorService {
  private lastCpuTimes: { idle: number; total: number } | null = null;

  /**
   * Get system metrics (CPU, Memory, Uptime)
   */
  async getSystemMetrics(): Promise<SystemMetricsDto> {
    // Get CPU usage (simplified - in production, use a proper monitoring library)
    const cpuUsage = this.getCPUUsage();

    // Get memory usage
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;

    // Get uptime (in seconds)
    const uptime = os.uptime();

    // Determine system status
    const memoryPercentage = (usedMemory / totalMemory) * 100;
    let status: 'healthy' | 'degraded' | 'down' = 'healthy';

    if (memoryPercentage > 90 || cpuUsage > 90) {
      status = 'degraded';
    }
    if (memoryPercentage > 95 || cpuUsage > 95) {
      status = 'down';
    }

    return {
      cpuUsage,
      memory: {
        usedMB: Math.round(usedMemory / 1024 / 1024),
        totalMB: Math.round(totalMemory / 1024 / 1024),
        percentage: Math.round(memoryPercentage),
      },
      uptime,
      status,
      timestamp: new Date(),
    };
  }

  /**
   * Calculate the CPU usage percentage from two consecutive CPU time samples.
   *
   * Node.js exposes CPU times as cumulative counters since the operating system
   * started. Because those values only grow, this method compares the current
   * sample with the previous sample and derives usage from the difference
   * between them.
   *
   * The calculation is:
   *
   * `CPU usage = 100 - ((idle delta / total delta) * 100)`
   *
   * On the first call, there is no previous sample to compare against, so the
   * method stores the current counters as the baseline and returns `0`.
   *
   * @returns CPU usage percentage in the inclusive range `0` to `100`.
   *
   * @example
   * ```ts
   * // First sample: only captures the baseline counters.
   * const firstSample = this.getCPUUsage();
   * // firstSample === 0
   *
   * // A later sample can be compared with the previous counters.
   * const secondSample = this.getCPUUsage();
   * // secondSample may be, for example, 37
   * ```
   */
  private getCPUUsage(): number {
    // Read a per-core CPU snapshot from the operating system.
    const cpus = os.cpus();
    // Accumulate how long all CPU cores stayed idle in this snapshot.
    let totalIdle = 0;
    // Accumulate all CPU time counters, also called total ticks.
    let totalTick = 0;

    // Visit every logical CPU core returned by Node.js.
    cpus.forEach((cpu) => {
      // Sum each cumulative time counter, such as user, system, and idle time.
      for (const type in cpu.times) {
        totalTick += cpu.times[type];
      }
      // Track only the idle counter so it can be compared separately later.
      totalIdle += cpu.times.idle;
    });

    // A previous sample is required to calculate a delta between two snapshots.
    if (this.lastCpuTimes) {
      // Delta means "change since the last sample" for idle CPU time.
      const idleDelta = totalIdle - this.lastCpuTimes.idle;
      // Delta means "change since the last sample" for total CPU time.
      const totalDelta = totalTick - this.lastCpuTimes.total;

      // Prevent division by zero or invalid sampling intervals.
      if (totalDelta > 0) {
        // Convert the idle ratio into active CPU usage percentage.
        const usagePercent = 100 - Math.round((idleDelta / totalDelta) * 100);
        // Store the latest counters so the next call has a new baseline.
        this.lastCpuTimes = { idle: totalIdle, total: totalTick };
        // Clamp the value so rounding anomalies stay inside the valid range.
        return Math.max(0, Math.min(100, usagePercent));
      }
    }

    // Store the first or unusable sample as the baseline for the next call.
    this.lastCpuTimes = { idle: totalIdle, total: totalTick };
    // Return zero because one snapshot alone cannot describe CPU activity.
    return 0;
  }

  /**
   * Get recent optimization history
   */
  async getOptimizationHistory(): Promise<OptimizationHistoryDto> {
    const results = await prisma.optimizationResult.findMany({
      where: { status: OptimizationStatus.COMPLETED },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        name: true,
        createdAt: true,
        iterations: true,
        executionTime: true,
        improvement: true,
        finalCost: true,
      },
    });

    const runs = results.map((result) => {
      // Use finalCost directly as fitness score (already calculated by worker)
      const fitnessScore = result.finalCost ? Number(result.finalCost) : 0;

      // Format duration
      const durationMs = result.executionTime || 0;
      const duration = this.formatDuration(durationMs);

      return {
        id: result.id,
        name: result.name,
        createdAt: result.createdAt,
        iterations: result.iterations || 0,
        duration,
        fitnessScore: Math.round(fitnessScore),
      };
    });

    return { runs };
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
