/**
 * Memory Profiling Utilities
 * 
 * Track memory usage during optimization and detect potential leaks.
 * Provides detailed memory statistics and alerting.
 */

export interface MemorySnapshot {
  timestamp: number
  heapUsed: number
  heapTotal: number
  external: number
  arrayBuffers: number
  rss: number
}

export type MemoryTrendSeverity = 'ok' | 'watch' | 'suspect'

export interface MemoryTrend {
  severity: MemoryTrendSeverity
  reason: string
  growthRateBytesPerSecond: number
  recentGrowthRateBytesPerSecond: number
  sampleCount: number
  durationMs: number
}

export interface MemoryStats {
  current: MemorySnapshot
  peak: MemorySnapshot
  average: number
  leakWarning: boolean
  growthRate: number // bytes per second
  trend: MemoryTrend
}

export interface MemoryProfilerOptions {
  maxSnapshots?: number
  checkIntervalMs?: number
  warningGrowthBytesPerSecond?: number
  suspectGrowthBytesPerSecond?: number
  minSnapshotsForWarning?: number
  recentWindowSize?: number
  snapshotProvider?: () => MemorySnapshot
}

export class MemoryProfiler {
  private snapshots: MemorySnapshot[] = []
  private readonly maxSnapshots: number
  private readonly warningGrowthBytesPerSecond: number
  private readonly suspectGrowthBytesPerSecond: number
  private readonly minSnapshotsForWarning: number
  private readonly recentWindowSize: number
  private readonly snapshotProvider: () => MemorySnapshot
  private lastCheck = 0
  private intervalId: ReturnType<typeof setInterval> | null = null
  private stats = {
    peakHeapUsed: 0,
    peakHeapTotal: 0,
    totalSnapshots: 0,
    leakWarnings: 0,
  }

  constructor(options: MemoryProfilerOptions = {}) {
    this.maxSnapshots = options.maxSnapshots || 1000
    this.warningGrowthBytesPerSecond = options.warningGrowthBytesPerSecond ?? 64 * 1024
    this.suspectGrowthBytesPerSecond = options.suspectGrowthBytesPerSecond ?? 256 * 1024
    this.minSnapshotsForWarning = options.minSnapshotsForWarning ?? 8
    this.recentWindowSize = options.recentWindowSize ?? 5
    this.snapshotProvider = options.snapshotProvider ?? MemoryProfiler.defaultProcessMemorySnapshot
    
    // Start periodic monitoring if interval provided
    if (options.checkIntervalMs) {
      this.startMonitoring(options.checkIntervalMs)
    }
  }

  private static defaultProcessMemorySnapshot(): MemorySnapshot {
    const gc = (globalThis as typeof globalThis & { gc?: () => void }).gc
    if (process.env.WORKER_MEMORY_FORCE_GC === 'true' && typeof gc === 'function') {
      gc()
    }

    const usage = process.memoryUsage()
    return {
      timestamp: Date.now(),
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      external: usage.external,
      arrayBuffers: usage.arrayBuffers || 0,
      rss: usage.rss,
    }
  }

  /**
   * Take a memory snapshot
   */
  snapshot(): MemorySnapshot {
    const snapshot = this.snapshotProvider()

    // Add to history
    this.snapshots.push(snapshot)
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.shift()
    }

    // Update stats
    this.stats.totalSnapshots++
    if (snapshot.heapUsed > this.stats.peakHeapUsed) {
      this.stats.peakHeapUsed = snapshot.heapUsed
    }
    if (snapshot.heapTotal > this.stats.peakHeapTotal) {
      this.stats.peakHeapTotal = snapshot.heapTotal
    }

    return snapshot
  }

  /**
   * Get current memory statistics
   */
  getStats(): MemoryStats {
    const current = this.snapshot()
    const peakSnapshot = this.snapshots.reduce((max, s) =>
      s.heapUsed > max.heapUsed ? s : max,
      this.snapshots[0] || current
    )

    // Calculate average heap usage
    const avgHeapUsed = this.snapshots.length > 0
      ? this.snapshots.reduce((sum, s) => sum + s.heapUsed, 0) / this.snapshots.length
      : current.heapUsed

    // Calculate growth rate
    const growthRate = this.calculateGrowthRate()
    const trend = this.calculateTrend(growthRate)

    const leakWarning = trend.severity === 'suspect'
    if (leakWarning) {
      this.stats.leakWarnings++
    }

    return {
      current,
      peak: peakSnapshot,
      average: avgHeapUsed,
      leakWarning,
      growthRate,
      trend,
    }
  }

  /**
   * Calculate memory growth rate in bytes per second
   */
  private calculateGrowthRate(): number {
    if (this.snapshots.length < 2) return 0

    const first = this.snapshots[0]!
    const last = this.snapshots[this.snapshots.length - 1]!
    const timeDiff = (last.timestamp - first.timestamp) / 1000 // seconds

    if (timeDiff === 0) return 0

    return (last.heapUsed - first.heapUsed) / timeDiff
  }

  private calculateRecentGrowthRate(windowSize = this.recentWindowSize): number {
    if (this.snapshots.length < windowSize) return 0

    const window = this.snapshots.slice(-windowSize)
    const first = window[0]!
    const last = window[window.length - 1]!
    const timeDiff = (last.timestamp - first.timestamp) / 1000

    if (timeDiff === 0) return 0

    return (last.heapUsed - first.heapUsed) / timeDiff
  }

  private calculateTrend(fullGrowthRate: number): MemoryTrend {
    const first = this.snapshots[0]
    const last = this.snapshots[this.snapshots.length - 1]
    const recentGrowthRate = this.calculateRecentGrowthRate()
    const durationMs = first && last ? last.timestamp - first.timestamp : 0

    if (this.snapshots.length < this.minSnapshotsForWarning) {
      return {
        severity: 'ok',
        reason: 'insufficient samples',
        growthRateBytesPerSecond: fullGrowthRate,
        recentGrowthRateBytesPerSecond: recentGrowthRate,
        sampleCount: this.snapshots.length,
        durationMs,
      }
    }

    if (
      recentGrowthRate > this.suspectGrowthBytesPerSecond &&
      fullGrowthRate > this.warningGrowthBytesPerSecond
    ) {
      return {
        severity: 'suspect',
        reason: 'sustained heap growth across full and recent windows',
        growthRateBytesPerSecond: fullGrowthRate,
        recentGrowthRateBytesPerSecond: recentGrowthRate,
        sampleCount: this.snapshots.length,
        durationMs,
      }
    }

    if (
      recentGrowthRate > this.warningGrowthBytesPerSecond ||
      fullGrowthRate > this.warningGrowthBytesPerSecond
    ) {
      return {
        severity: 'watch',
        reason: 'heap is growing; continue monitoring',
        growthRateBytesPerSecond: fullGrowthRate,
        recentGrowthRateBytesPerSecond: recentGrowthRate,
        sampleCount: this.snapshots.length,
        durationMs,
      }
    }

    return {
      severity: 'ok',
      reason: 'heap growth below threshold or plateaued',
      growthRateBytesPerSecond: fullGrowthRate,
      recentGrowthRateBytesPerSecond: recentGrowthRate,
      sampleCount: this.snapshots.length,
      durationMs,
    }
  }

  /**
   * Format bytes to human-readable string
   */
  static formatBytes(bytes: number): string {
    if (!Number.isFinite(bytes)) return '0 B'

    const sign = bytes < 0 ? '-' : ''
    const absoluteBytes = Math.abs(bytes)
    if (absoluteBytes === 0) return '0 B'
    
    const units = ['B', 'KB', 'MB', 'GB', 'TB']
    const k = 1024
    const i = Math.min(
      units.length - 1,
      Math.max(0, Math.floor(Math.log(absoluteBytes) / Math.log(k)))
    )
    
    return sign + parseFloat((absoluteBytes / Math.pow(k, i)).toFixed(2)) + ' ' + units[i]
  }

  /**
   * Get formatted stats for logging
   */
  getFormattedStats(): string {
    const stats = this.getStats()
    return [
      `Memory Stats:`,
      `  Current: ${MemoryProfiler.formatBytes(stats.current.heapUsed)}`,
      `  Peak: ${MemoryProfiler.formatBytes(stats.peak.heapUsed)}`,
      `  Average: ${MemoryProfiler.formatBytes(stats.average)}`,
      `  Growth: ${MemoryProfiler.formatBytes(stats.growthRate)}/s`,
      `  Recent Growth: ${MemoryProfiler.formatBytes(stats.trend.recentGrowthRateBytesPerSecond)}/s`,
      `  RSS: ${MemoryProfiler.formatBytes(stats.current.rss)}`,
      `  Memory Trend: ${stats.trend.severity} - ${stats.trend.reason}`,
      stats.leakWarning ? '  ⚠️  Possible memory leak; inspect heap/caches' : '',
    ].join('\n')
  }

  /**
   * Start periodic monitoring
   */
  startMonitoring(intervalMs: number): void {
    this.stopMonitoring()
    this.intervalId = setInterval(() => {
      this.snapshot()
    }, intervalMs)
  }

  /**
   * Stop periodic monitoring
   */
  stopMonitoring(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId)
      this.intervalId = null
    }
  }

  /**
   * Check if memory usage exceeds threshold
   */
  checkThreshold(thresholdBytes: number): boolean {
    const current = this.snapshot()
    return current.heapUsed > thresholdBytes
  }

  /**
   * Get all snapshots
   */
  getSnapshots(): MemorySnapshot[] {
    return [...this.snapshots]
  }

  /**
   * Get internal statistics
   */
  getInternalStats() {
    return {
      ...this.stats,
      snapshotCount: this.snapshots.length,
      maxSnapshots: this.maxSnapshots,
      warningGrowthBytesPerSecond: this.warningGrowthBytesPerSecond,
      suspectGrowthBytesPerSecond: this.suspectGrowthBytesPerSecond,
      minSnapshotsForWarning: this.minSnapshotsForWarning,
      recentWindowSize: this.recentWindowSize,
    }
  }

  /**
   * Reset all data
   */
  reset(): void {
    this.snapshots = []
    this.stats = {
      peakHeapUsed: 0,
      peakHeapTotal: 0,
      totalSnapshots: 0,
      leakWarnings: 0,
    }
  }

  /**
   * Destroy profiler and cleanup
   */
  destroy(): void {
    this.stopMonitoring()
    this.reset()
  }
}

/**
 * Simple memory tracker for specific operations
 */
export class MemoryTracker {
  private startMemory: number
  private checkpoints: Array<{ label: string; memory: number }> = []

  constructor() {
    this.startMemory = process.memoryUsage().heapUsed
  }

  /**
   * Record a checkpoint
   */
  checkpoint(label: string): void {
    this.checkpoints.push({
      label,
      memory: process.memoryUsage().heapUsed,
    })
  }

  /**
   * Get memory delta from start
   */
  getDelta(): number {
    return process.memoryUsage().heapUsed - this.startMemory
  }

  /**
   * Get formatted report
   */
  getReport(): string {
    const lines: string[] = [
      'Memory Usage Report:',
      `  Start: ${MemoryProfiler.formatBytes(this.startMemory)}`,
    ]

    let prevMemory = this.startMemory
    for (const checkpoint of this.checkpoints) {
      const delta = checkpoint.memory - prevMemory
      lines.push(
        `  ${checkpoint.label}: ${MemoryProfiler.formatBytes(checkpoint.memory)} (${delta >= 0 ? '+' : ''}${MemoryProfiler.formatBytes(delta)})`
      )
      prevMemory = checkpoint.memory
    }

    const totalDelta = this.getDelta()
    lines.push(`  Total Change: ${totalDelta >= 0 ? '+' : ''}${MemoryProfiler.formatBytes(totalDelta)}`)

    return lines.join('\n')
  }
}

/**
 * Performance metrics collector
 */
export interface PerformanceMetrics {
  iterationsPerSecond: number
  averageIterationTime: number
  totalIterations: number
  totalTime: number
  memoryEfficiency: number // iterations per MB
}

export class PerformanceCollector {
  private iterationTimes: number[] = []
  private startTime: number = 0
  private memoryProfiler: MemoryProfiler

  constructor() {
    this.memoryProfiler = new MemoryProfiler()
  }

  /**
   * Start collection
   */
  start(): void {
    this.startTime = Date.now()
    this.memoryProfiler.reset()
  }

  /**
   * Record iteration completion
   */
  recordIteration(durationMs: number): void {
    this.iterationTimes.push(durationMs)
    
    // Keep only last 1000 iterations
    if (this.iterationTimes.length > 1000) {
      this.iterationTimes.shift()
    }
  }

  /**
   * Get performance metrics
   */
  getMetrics(): PerformanceMetrics {
    const totalTime = Date.now() - this.startTime
    const totalIterations = this.iterationTimes.length
    
    const avgTime = totalIterations > 0
      ? this.iterationTimes.reduce((a, b) => a + b, 0) / totalIterations
      : 0

    const iterationsPerSecond = avgTime > 0
      ? 1000 / avgTime
      : 0

    const memoryStats = this.memoryProfiler.getStats()
    const memoryEfficiency = memoryStats.current.heapUsed > 0
      ? totalIterations / (memoryStats.current.heapUsed / (1024 * 1024))
      : 0

    return {
      iterationsPerSecond,
      averageIterationTime: avgTime,
      totalIterations,
      totalTime,
      memoryEfficiency,
    }
  }

  /**
   * Get formatted report
   */
  getReport(): string {
    const metrics = this.getMetrics()
    const memoryStats = this.memoryProfiler.getStats()

    return [
      'Performance Report:',
      `  Iterations: ${metrics.totalIterations.toLocaleString()}`,
      `  Total Time: ${(metrics.totalTime / 1000).toFixed(2)}s`,
      `  Speed: ${metrics.iterationsPerSecond.toFixed(2)} iter/s`,
      `  Avg Time: ${metrics.averageIterationTime.toFixed(2)}ms`,
      `  Memory: ${MemoryProfiler.formatBytes(memoryStats.current.heapUsed)}`,
      `  Efficiency: ${metrics.memoryEfficiency.toFixed(2)} iter/MB`,
    ].join('\n')
  }

  destroy(): void {
    this.iterationTimes = []
    this.memoryProfiler.destroy()
    this.startTime = 0
  }
}
