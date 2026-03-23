/**
 * Sliding Window Data Structure
 * 
 * Maintains a fixed-size window of recent data.
 * Automatically evicts oldest data when capacity is reached.
 * Perfect for keeping only the most recent iterations for
 * real-time display without unbounded memory growth.
 * 
 * Usage:
 * const window = new SlidingWindow<IterationData>(100);
 * window.add(data);
 * const recent = window.toArray(); // Get all data in window
 */

export interface SlidingWindowStats {
  size: number
  capacity: number
  totalAdded: number
  totalEvicted: number
}

export class SlidingWindow<T> {
  private buffer: T[]
  private stats = {
    totalAdded: 0,
    totalEvicted: 0,
  }

  constructor(private capacity: number) {
    if (capacity <= 0) {
      throw new Error('Capacity must be greater than 0')
    }
    this.buffer = []
  }

  /**
   * Add item to window
   * If at capacity, removes oldest item
   */
  add(item: T): void {
    if (this.buffer.length >= this.capacity) {
      this.buffer.shift() // Remove oldest
      this.stats.totalEvicted++
    }
    
    this.buffer.push(item)
    this.stats.totalAdded++
  }

  /**
   * Add multiple items at once
   */
  addMany(items: T[]): void {
    for (const item of items) {
      this.add(item)
    }
  }

  /**
   * Get all items (oldest first)
   */
  toArray(): T[] {
    return [...this.buffer]
  }

  /**
   * Get items in reverse order (newest first)
   */
  toArrayReversed(): T[] {
    return [...this.buffer].reverse()
  }

  /**
   * Get oldest item
   */
  oldest(): T | undefined {
    return this.buffer[0]
  }

  /**
   * Get newest item
   */
  newest(): T | undefined {
    return this.buffer[this.buffer.length - 1]
  }

  /**
   * Get item at index (0 = oldest)
   */
  at(index: number): T | undefined {
    return this.buffer[index]
  }

  /**
   * Get slice of items
   */
  slice(start?: number, end?: number): T[] {
    return this.buffer.slice(start, end)
  }

  /**
   * Check if window contains an item (using provided comparator)
   */
  contains(predicate: (item: T) => boolean): boolean {
    return this.buffer.some(predicate)
  }

  /**
   * Find item in window
   */
  find(predicate: (item: T) => boolean): T | undefined {
    return this.buffer.find(predicate)
  }

  /**
   * Filter items
   */
  filter(predicate: (item: T) => boolean): T[] {
    return this.buffer.filter(predicate)
  }

  /**
   * Map over items
   */
  map<U>(callback: (item: T, index: number) => U): U[] {
    return this.buffer.map(callback)
  }

  /**
   * Reduce items
   */
  reduce<U>(callback: (acc: U, item: T, index: number) => U, initial: U): U {
    return this.buffer.reduce(callback, initial)
  }

  /**
   * Get current size
   */
  get size(): number {
    return this.buffer.length
  }

  /**
   * Check if empty
   */
  get isEmpty(): boolean {
    return this.buffer.length === 0
  }

  /**
   * Check if at capacity
   */
  get isFull(): boolean {
    return this.buffer.length >= this.capacity
  }

  /**
   * Get statistics
   */
  getStats(): SlidingWindowStats {
    return {
      size: this.buffer.length,
      capacity: this.capacity,
      totalAdded: this.stats.totalAdded,
      totalEvicted: this.stats.totalEvicted,
    }
  }

  /**
   * Clear all items
   */
  clear(): void {
    this.buffer = []
    this.stats.totalAdded = 0
    this.stats.totalEvicted = 0
  }

  /**
   * Iterate over items
   */
  *[Symbol.iterator](): Iterator<T> {
    for (const item of this.buffer) {
      yield item
    }
  }

  /**
   * Get estimated memory size in bytes
   */
  estimateMemorySize(): number {
    // Rough estimate based on average object size
    // In production, you'd want more accurate measurement
    const sampleSize = Math.min(10, this.buffer.length)
    if (sampleSize === 0) return 0
    
    let totalSize = 0
    for (let i = 0; i < sampleSize; i++) {
      totalSize += JSON.stringify(this.buffer[i]).length * 2 // UTF-16
    }
    
    return (totalSize / sampleSize) * this.buffer.length
  }
}

/**
 * Circular buffer implementation for fixed-size sliding window
 * More memory efficient than array for fixed-size operations
 */
export class CircularBuffer<T> {
  private buffer: (T | undefined)[]
  private head = 0
  private tail = 0
  private count = 0

  constructor(private capacity: number) {
    this.buffer = new Array(capacity)
  }

  /**
   * Add item to buffer
   */
  add(item: T): void {
    if (this.count < this.capacity) {
      // Buffer not full yet
      this.buffer[this.tail] = item
      this.tail = (this.tail + 1) % this.capacity
      this.count++
    } else {
      // Buffer full, overwrite oldest
      this.buffer[this.tail] = item
      this.tail = (this.tail + 1) % this.capacity
      this.head = (this.head + 1) % this.capacity
    }
  }

  /**
   * Get all items in order (oldest first)
   */
  toArray(): T[] {
    const result: T[] = []
    let index = this.head
    
    for (let i = 0; i < this.count; i++) {
      const item = this.buffer[index]
      if (item !== undefined) {
        result.push(item)
      }
      index = (index + 1) % this.capacity
    }
    
    return result
  }

  /**
   * Get current size
   */
  get size(): number {
    return this.count
  }

  /**
   * Get oldest item
   */
  oldest(): T | undefined {
    if (this.count === 0) return undefined
    return this.buffer[this.head] as T
  }

  /**
   * Get newest item
   */
  newest(): T | undefined {
    if (this.count === 0) return undefined
    const index = (this.tail - 1 + this.capacity) % this.capacity
    return this.buffer[index] as T
  }

  /**
   * Clear buffer
   */
  clear(): void {
    this.buffer = new Array(this.capacity)
    this.head = 0
    this.tail = 0
    this.count = 0
  }
}
