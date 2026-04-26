/**
 * Chart Data Utilities
 * 
 * Provides data decimation algorithms for performance optimization
 * when rendering large datasets (20,000+ iterations) in charts.
 * 
 * Algorithms implemented:
 * - LTTB (Largest Triangle Three Buckets) - Best visual fidelity
 * - Step - Simple every Nth point
 * - MinMax - Keep min/max in each bucket
 * 
 * Reference: https://skemman.is/bitstream/1946/15343/3/SS_MSthesis.pdf
 */

export interface DataPoint {
  iteration: number
}

/**
 * LTTB (Largest Triangle Three Buckets) downsampling algorithm
 * 
 * This algorithm preserves the visual appearance of the line chart
 * better than simple sampling methods. It works by:
 * 1. Always keeping the first and last points
 * 2. Dividing remaining points into buckets
 * 3. Selecting point in each bucket that forms the largest triangle
 *    with the point from the previous bucket and the average of the next bucket
 * 
 * Time complexity: O(n)
 * Space complexity: O(1)
 */
export function lttbDecimation<T extends { iteration: number }>(
  data: T[],
  threshold: number
): T[] {
  if (data.length <= threshold || threshold <= 2) {
    return data
  }

  const sampled: T[] = []
  sampled.push(data[0]) // Always keep first point

  const bucketSize = (data.length - 2) / (threshold - 2)
  let a = 0 // Point selected in previous bucket

  for (let i = 0; i < threshold - 2; i++) {
    const avgRangeStart = Math.floor((i + 0) * bucketSize) + 1
    const avgRangeEnd = Math.floor((i + 1) * bucketSize) + 1
    const avgRange = data.slice(avgRangeStart, avgRangeEnd)

    // Calculate average of next bucket for triangle area calculation
    const avgX = avgRange.reduce((sum, p) => sum + p.iteration, 0) / avgRange.length
    const avgY = avgRange.reduce((sum, p) => sum + getValue(p), 0) / avgRange.length

    const rangeOffs = Math.floor((i + 0) * bucketSize) + 1
    const rangeTo = Math.floor((i + 1) * bucketSize) + 1

    // Find point with maximum triangle area
    let maxArea = -1
    let maxIdx = rangeOffs

    for (let j = rangeOffs; j < rangeTo && j < data.length - 1; j++) {
      const area = Math.abs(
        (data[a].iteration - avgX) * (getValue(data[j]) - getValue(data[a])) -
        (data[a].iteration - getIteration(data[j])) * (avgY - getValue(data[a]))
      )

      if (area > maxArea) {
        maxArea = area
        maxIdx = j
      }
    }

    sampled.push(data[maxIdx])
    a = maxIdx
  }

  sampled.push(data[data.length - 1]) // Always keep last point
  return sampled
}

/**
 * Simple step decimation - keep every Nth point
 * Fastest but lowest visual fidelity
 */
export function stepDecimation<T extends { iteration: number }>(
  data: T[],
  step: number
): T[] {
  if (step <= 1) return data
  return data.filter((_, index) => index % step === 0)
}

/**
 * Min-Max decimation - keep min and max in each bucket
 * Good for preserving peaks and valleys
 */
export function minMaxDecimation<T extends { iteration: number }>(
  data: T[],
  threshold: number
): T[] {
  if (data.length <= threshold) return data

  const bucketSize = Math.ceil(data.length / threshold)
  const result: T[] = []

  for (let i = 0; i < data.length; i += bucketSize) {
    const bucket = data.slice(i, i + bucketSize)
    if (bucket.length === 0) continue

    // Find min and max in bucket
    let minPoint = bucket[0]
    let maxPoint = bucket[0]

    for (const point of bucket) {
      if (getValue(point) < getValue(minPoint)) minPoint = point
      if (getValue(point) > getValue(maxPoint)) maxPoint = point
    }

    // Add points in order of iteration
    if (minPoint.iteration < maxPoint.iteration) {
      result.push(minPoint)
      if (minPoint !== maxPoint) result.push(maxPoint)
    } else {
      result.push(maxPoint)
      if (minPoint !== maxPoint) result.push(minPoint)
    }
  }

  return result
}

/**
 * Smart decimation that chooses the best algorithm based on data size
 */
export function smartDecimation<T extends { iteration: number }>(
  data: T[],
  maxPoints: number = 500
): T[] {
  if (data.length <= maxPoints) return data

  // Use LTTB for best visual fidelity
  return lttbDecimation(data, maxPoints)
}

/**
 * Aggregate data into buckets for chart display
 */
export function aggregateData<T extends { iteration: number }>(
  data: T[],
  bucketSize: number,
  aggregation: 'avg' | 'min' | 'max' | 'last' = 'avg'
): Array<{ iteration: number; value: number }> {
  const result: Array<{ iteration: number; value: number }> = []

  for (let i = 0; i < data.length; i += bucketSize) {
    const bucket = data.slice(i, i + bucketSize)
    const midIteration = bucket[Math.floor(bucket.length / 2)].iteration

    let value: number
    switch (aggregation) {
      case 'min':
        value = Math.min(...bucket.map(getValue))
        break
      case 'max':
        value = Math.max(...bucket.map(getValue))
        break
      case 'last':
        value = getValue(bucket[bucket.length - 1])
        break
      case 'avg':
      default:
        value = bucket.reduce((sum, p) => sum + getValue(p), 0) / bucket.length
    }

    result.push({ iteration: midIteration, value })
  }

  return result
}

/**
 * Calculate trend percentage
 */
export function calculateTrend(
  current: number,
  initial: number
): { direction: 'up' | 'down' | 'neutral'; percentage: string } {
  if (initial === 0) return { direction: 'neutral', percentage: '0%' }
  
  const change = ((current - initial) / initial) * 100
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'
  const percentage = Math.abs(change).toFixed(1) + '%'
  
  return { direction, percentage }
}

/**
 * Get sliding window of data (for real-time updates)
 */
export function getSlidingWindow<T extends { iteration: number }>(
  data: T[],
  windowSize: number
): T[] {
  if (data.length <= windowSize) return data
  return data.slice(-windowSize)
}

/**
 * Format iteration number for display
 */
export function formatIteration(iteration: number): string {
  if (iteration >= 1000000) {
    return (iteration / 1000000).toFixed(1) + 'M'
  } else if (iteration >= 1000) {
    return (iteration / 1000).toFixed(0) + 'k'
  }
  return iteration.toString()
}

/**
 * Helper to get numeric value from data point
 */
function getValue(point: { iteration: number }): number {
  const record = point as unknown as Record<string, unknown>
  // Try common value fields
  const fields = ['value', 'cost', 'bestCost', 'currentCost', 'temperature', 'y']
  for (const field of fields) {
    if (typeof record[field] === 'number') {
      return record[field]
    }
  }
  return 0
}

/**
 * Helper to get iteration from data point
 */
function getIteration(point: { iteration: number }): number {
  return point.iteration ?? 0
}

/**
 * Prepare data for Recharts
 * Ensures all data points have the required structure
 */
export function prepareChartData<T extends Record<string, unknown>>(
  data: T[],
  xKey: string = 'iteration',
  yKeys: string[]
): Array<Record<string, number | string>> {
  return data.map(item => {
    const result: Record<string, number | string> = {}
    
    // Add iteration/x-axis
    result[xKey] = (item[xKey] as number) ?? 0
    
    // Add y-axis values
    for (const key of yKeys) {
      result[key] = (item[key] as number) ?? 0
    }
    
    return result
  })
}
