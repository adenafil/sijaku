/**
 * LRU (Least Recently Used) Cache Implementation
 * 
 * Provides O(1) lookups and automatic eviction of least recently used items.
 * Perfect for tabu list management where we need fast lookups and
 * limited memory footprint.
 * 
 * Features:
 * - O(1) get and set operations
 * - Automatic eviction when capacity reached
 * - Size tracking
 * - Hit/miss statistics
 * 
 * Usage:
 * const cache = new LRUCache<string, TabuMove>(10000);
 * cache.set(moveKey, moveData);
 * if (cache.has(moveKey)) { ... }
 */

export interface LRUCacheStats {
  size: number
  capacity: number
  hits: number
  misses: number
  evictions: number
  hitRate: number
}

export class LRUCache<K, V> {
  private cache: Map<K, V>
  private stats = {
    hits: 0,
    misses: 0,
    evictions: 0,
  }

  constructor(private capacity: number) {
    if (capacity <= 0) {
      throw new Error('Capacity must be greater than 0')
    }
    this.cache = new Map()
  }

  /**
   * Get value from cache and mark as recently used
   */
  get(key: K): V | undefined {
    const value = this.cache.get(key)
    
    if (value !== undefined) {
      // Move to end (most recently used)
      this.cache.delete(key)
      this.cache.set(key, value)
      this.stats.hits++
      return value
    }
    
    this.stats.misses++
    return undefined
  }

  /**
   * Check if key exists in cache (doesn't update recency)
   */
  has(key: K): boolean {
    return this.cache.has(key)
  }

  /**
   * Set value in cache
   */
  set(key: K, value: V): void {
    // If key exists, delete it first to update recency
    if (this.cache.has(key)) {
      this.cache.delete(key)
    }
    
    // Evict oldest item if at capacity
    if (this.cache.size >= this.capacity) {
      const firstKey = this.cache.keys().next().value
      if (firstKey !== undefined) {
        this.cache.delete(firstKey)
        this.stats.evictions++
      }
    }
    
    this.cache.set(key, value)
  }

  /**
   * Delete key from cache
   */
  delete(key: K): boolean {
    return this.cache.delete(key)
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.cache.clear()
    this.stats.hits = 0
    this.stats.misses = 0
    this.stats.evictions = 0
  }

  /**
   * Get current size
   */
  get size(): number {
    return this.cache.size
  }

  /**
   * Get cache statistics
   */
  getStats(): LRUCacheStats {
    const total = this.stats.hits + this.stats.misses
    return {
      size: this.cache.size,
      capacity: this.capacity,
      hits: this.stats.hits,
      misses: this.stats.misses,
      evictions: this.stats.evictions,
      hitRate: total > 0 ? this.stats.hits / total : 0,
    }
  }

  /**
   * Get all keys (in order of recency, oldest first)
   */
  keys(): IterableIterator<K> {
    return this.cache.keys()
  }

  /**
   * Get all values (in order of recency, oldest first)
   */
  values(): IterableIterator<V> {
    return this.cache.values()
  }

  /**
   * Iterate over entries
   */
  entries(): IterableIterator<[K, V]> {
    return this.cache.entries()
  }

  /**
   * Convert to array (oldest first)
   */
  toArray(): Array<{ key: K; value: V }> {
    const result: Array<{ key: K; value: V }> = []
    for (const [key, value] of this.cache.entries()) {
      result.push({ key, value })
    }
    return result
  }

  /**
   * Get the oldest entry (least recently used)
   */
  peekOldest(): { key: K; value: V } | undefined {
    const first = this.cache.entries().next()
    if (first.done) return undefined
    return { key: first.value[0], value: first.value[1] }
  }

  /**
   * Get the newest entry (most recently used)
   */
  peekNewest(): { key: K; value: V } | undefined {
    let last: [K, V] | undefined
    for (const entry of this.cache.entries()) {
      last = entry
    }
    if (!last) return undefined
    return { key: last[0], value: last[1] }
  }
}

/**
 * Tabu move cache specialized for optimization
 * 
 * Stores tabu moves with their expiration iteration
 * Automatically checks if a move is still tabu active
 */
export interface TabuMove {
  iteration: number
  expirationIteration: number
  moveType: string
}

export class TabuListCache {
  private cache: LRUCache<string, TabuMove>
  private currentIteration = 0

  constructor(capacity: number = 10000) {
    this.cache = new LRUCache<string, TabuMove>(capacity)
  }

  /**
   * Update current iteration counter
   */
  setIteration(iteration: number): void {
    this.currentIteration = iteration
    
    // Periodically clean expired entries (every 100 iterations)
    if (iteration % 100 === 0) {
      this.cleanExpired()
    }
  }

  /**
   * Add a move to the tabu list
   */
  add(moveKey: string, tenure: number, moveType: string): void {
    this.cache.set(moveKey, {
      iteration: this.currentIteration,
      expirationIteration: this.currentIteration + tenure,
      moveType,
    })
  }

  /**
   * Check if a move is currently tabu
   */
  isTabu(moveKey: string): boolean {
    const move = this.cache.get(moveKey)
    if (!move) return false
    
    return this.currentIteration < move.expirationIteration
  }

  /**
   * Get tabu info for a move
   */
  getTabuInfo(moveKey: string): TabuMove | undefined {
    return this.cache.get(moveKey)
  }

  /**
   * Get remaining tabu tenure for a move
   */
  getRemainingTenure(moveKey: string): number {
    const move = this.cache.get(moveKey)
    if (!move) return 0
    
    return Math.max(0, move.expirationIteration - this.currentIteration)
  }

  /**
   * Remove expired entries
   */
  private cleanExpired(): void {
    const toDelete: string[] = []
    
    for (const [key, move] of this.cache.entries()) {
      if (move.expirationIteration <= this.currentIteration) {
        toDelete.push(key as string)
      }
    }
    
    for (const key of toDelete) {
      this.cache.delete(key as string)
    }
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      ...this.cache.getStats(),
      currentIteration: this.currentIteration,
    }
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.cache.clear()
    this.currentIteration = 0
  }

  /**
   * Get current size
   */
  get size(): number {
    return this.cache.size
  }
}
