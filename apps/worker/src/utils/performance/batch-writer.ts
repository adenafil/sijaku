import { randomUUID } from 'crypto'

/**
 * Batch Database Writer
 * 
 * Accumulates database writes and flushes them in batches to reduce
 * database load and improve performance.
 * 
 * Usage:
 * const batchWriter = new BatchWriter(100); // Batch size of 100
 * batchWriter.add(iterationData);
 * await batchWriter.flush(); // Flush on completion
 * batchWriter.destroy(); // Cleanup
 */

export interface IterationData {
  optimizationId: string
  iteration: number
  cost: number
  temperature: number | null
  hardViolations: number
  softViolations: number
  tabuHits: number
  tabuSize?: number           // v2.4.0: Current tabu list size
  // v2.4.0: Complete real-time metrics
  bestCost?: number           // Best cost achieved so far
  acceptedMoves?: number      // Cumulative accepted moves
  rejectedMoves?: number      // Cumulative rejected moves
  totalReheats?: number       // Total reheats count
  stagnationCount?: number    // Current stagnation count
  phase?: string              // Current optimization phase
  improvement?: number        // Percentage improvement from initial cost
  initialCost?: number        // Initial cost for improvement calculation
}

export interface BatchWriterConfig {
  batchSize?: number
  flushIntervalMs?: number
  maxBufferSize?: number
  dropOnOverflow?: boolean
  onFlush?: (data: IterationData[]) => Promise<void>
  onError?: (error: Error, data: IterationData[]) => void
}

export class BatchWriter {
  private buffer: IterationData[] = []
  private readonly batchSize: number
  private readonly flushIntervalMs: number
  private readonly maxBufferSize: number
  private readonly dropOnOverflow: boolean
  private flushTimer: ReturnType<typeof setInterval> | null = null
  private flushPromise: Promise<void> | null = null
  private isDestroyed = false
  private stats = {
    totalWritten: 0,
    batchesFlushed: 0,
    errors: 0,
  }

  constructor(private config: BatchWriterConfig = {}) {
    this.batchSize = config.batchSize || 100
    this.flushIntervalMs = config.flushIntervalMs || 5000
    this.maxBufferSize = config.maxBufferSize ?? this.batchSize * 10
    this.dropOnOverflow = config.dropOnOverflow ?? false

    // Start periodic flush timer
    this.flushTimer = setInterval(() => {
      if (this.buffer.length > 0) {
        this.flush().catch(console.error)
      }
    }, this.flushIntervalMs)
  }

  /**
   * Add data to the batch buffer
   */
  add(data: IterationData): void {
    if (this.isDestroyed) {
      throw new Error('BatchWriter has been destroyed')
    }

    if (this.buffer.length + 1 > this.maxBufferSize) {
      this.handleAddOverflow()
    }

    this.buffer.push(data)

    // Flush immediately if batch size reached
    if (this.buffer.length >= this.batchSize) {
      this.flush().catch(console.error)
    }
  }

  /**
   * Flush all buffered data to database
   */
  async flush(): Promise<void> {
    if (this.isDestroyed || this.buffer.length === 0) {
      return
    }

    // Prevent concurrent flushes
    if (this.flushPromise) {
      await this.flushPromise
      return
    }

    this.flushPromise = this.doFlush()
    
    try {
      await this.flushPromise
    } finally {
      this.flushPromise = null
    }
  }

  private async doFlush(): Promise<void> {
    // Take current buffer and clear it
    const dataToFlush = [...this.buffer]
    this.buffer = []

    try {
      if (this.config.onFlush) {
        await this.config.onFlush(dataToFlush)
      }

      this.stats.totalWritten += dataToFlush.length
      this.stats.batchesFlushed++
    } catch (error) {
      this.stats.errors++
      
      // Put data back in buffer for retry
      this.buffer.unshift(...dataToFlush)
      this.enforceBufferLimit()
      
      if (this.config.onError) {
        this.config.onError(error as Error, dataToFlush)
      }
      
      throw error
    }
  }

  private handleAddOverflow(): void {
    if (this.dropOnOverflow) {
      this.buffer.shift()
      return
    }

    throw new Error(
      `BatchWriter buffer exceeded maxBufferSize (${this.buffer.length + 1}/${this.maxBufferSize})`
    )
  }

  private enforceBufferLimit(): void {
    if (this.buffer.length <= this.maxBufferSize) {
      return
    }

    const error = new Error(
      `BatchWriter buffer exceeded maxBufferSize (${this.buffer.length}/${this.maxBufferSize})`
    )

    if (this.dropOnOverflow) {
      this.buffer.splice(0, this.buffer.length - this.maxBufferSize)
      return
    }

    throw error
  }

  /**
   * Get current statistics
   */
  getStats() {
    return {
      ...this.stats,
      bufferSize: this.buffer.length,
      isFlushing: this.flushPromise !== null,
      maxBufferSize: this.maxBufferSize,
      flushIntervalMs: this.flushIntervalMs,
      isDestroyed: this.isDestroyed,
    }
  }

  /**
   * Destroy the batch writer and cleanup resources
   */
  async destroy(): Promise<void> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }

    // Final flush
    await this.flush()
    this.isDestroyed = true
  }
}

/**
 * Create a batch writer for optimization iterations
 */
export function createIterationBatchWriter(
  optimizationId: string,
  saveFunction: (data: IterationData[]) => Promise<void>,
  batchSize = 100
): BatchWriter {
  return new BatchWriter({
    batchSize,
    flushIntervalMs: 5000, // Flush every 5 seconds max
    onFlush: saveFunction,
    onError: (error, data) => {
      console.error(`Batch write error for optimization ${optimizationId}:`, error)
      console.error(`Failed to write ${data.length} iterations`)
    },
  })
}

/**
 * Bulk insert iterations using Prisma createMany
 * More efficient than individual upserts
 */
export async function bulkInsertIterations(
  prisma: any,
  optimizationId: string,
  iterations: IterationData[]
): Promise<void> {
  if (iterations.length === 0) return

  const payload = iterations.map(data => ({
    optimizationId,
    iteration: data.iteration,
    cost: data.cost,
    bestCost: data.bestCost ?? null,
    temperature: data.temperature,
    hardViolations: data.hardViolations,
    softViolations: data.softViolations,
    tabuHits: data.tabuHits,
    tabuSize: data.tabuSize ?? null,
    acceptedMoves: data.acceptedMoves ?? 0,
    rejectedMoves: data.rejectedMoves ?? 0,
    totalReheats: data.totalReheats ?? 0,
    stagnationCount: data.stagnationCount ?? 0,
    phase: data.phase ?? null,
    improvement: data.improvement ?? null,
  }))

  try {
    await prisma.optimizationIteration.createMany({
      data: payload,
      skipDuplicates: true,
    })
    return
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('bulkInsertIterations createMany failed, falling back to per-iteration upsert', {
      optimizationId,
      count: iterations.length,
      message,
    })
  }

  for (const data of iterations) {
    await upsertIterationOptimized(prisma, {
      ...data,
      optimizationId,
    })
  }
}

/**
 * Optimized upsert for single iteration
 * Uses raw query for better performance than Prisma upsert
 */
export async function upsertIterationOptimized(
  prisma: any,
  data: IterationData
): Promise<void> {
  // Using raw query for better performance
  await prisma.$executeRaw`
    INSERT INTO optimization_iterations (
      id, optimizationId, iteration, cost, bestCost, temperature,
      hardViolations, softViolations, tabuHits, tabuSize, createdAt,
      acceptedMoves, rejectedMoves, totalReheats, stagnationCount, phase, improvement
    ) VALUES (
      ${randomUUID()}, ${data.optimizationId}, ${data.iteration}, ${data.cost},
      ${data.bestCost || null}, ${data.temperature}, ${data.hardViolations}, ${data.softViolations},
      ${data.tabuHits}, ${data.tabuSize || null}, ${new Date()},
      ${data.acceptedMoves ?? 0}, ${data.rejectedMoves ?? 0}, ${data.totalReheats ?? 0},
      ${data.stagnationCount ?? 0}, ${data.phase || null}, ${data.improvement || null}
    )
    ON DUPLICATE KEY UPDATE
      cost = VALUES(cost),
      bestCost = VALUES(bestCost),
      temperature = VALUES(temperature),
      hardViolations = VALUES(hardViolations),
      softViolations = VALUES(softViolations),
      tabuHits = VALUES(tabuHits),
      tabuSize = VALUES(tabuSize),
      acceptedMoves = VALUES(acceptedMoves),
      rejectedMoves = VALUES(rejectedMoves),
      totalReheats = VALUES(totalReheats),
      stagnationCount = VALUES(stagnationCount),
      phase = VALUES(phase),
      improvement = VALUES(improvement)
  `
}
