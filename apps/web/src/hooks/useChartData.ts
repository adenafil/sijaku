import { useMemo } from 'react'
import {
  smartDecimation,
  lttbDecimation,
  stepDecimation,
  minMaxDecimation,
  getSlidingWindow,
  calculateTrend,
  type DataPoint,
} from '@/lib/charts/decimation'

type DecimationAlgorithm = 'lttb' | 'step' | 'minmax' | 'smart'

interface UseChartDataOptions {
  maxPoints?: number
  algorithm?: DecimationAlgorithm
  useSlidingWindow?: boolean
  windowSize?: number
}

interface UseChartDataReturn<T extends { iteration: number }> {
  data: T[]
  isDecimated: boolean
  originalCount: number
  decimatedCount: number
  compressionRatio: string
}

/**
 * Hook to process and decimate chart data for performance
 * 
 * @param rawData - Raw iteration data from optimization
 * @param options - Configuration options
 * @returns Processed data with metadata
 * 
 * @example
 * const { data, isDecimated, compressionRatio } = useChartData(iterations, {
 *   maxPoints: 500,
 *   algorithm: 'lttb'
 * })
 */
export function useChartData<T extends { iteration: number }>(
  rawData: T[],
  options: UseChartDataOptions = {}
): UseChartDataReturn<T> {
  const {
    maxPoints = 500,
    algorithm = 'smart',
    useSlidingWindow = false,
    windowSize = 1000,
  } = options

  const result = useMemo(() => {
    if (!rawData || rawData.length === 0) {
      return {
        data: [],
        isDecimated: false,
        originalCount: 0,
        decimatedCount: 0,
        compressionRatio: '1x',
      }
    }

    // Apply sliding window for real-time data if needed
    let processedData = useSlidingWindow
      ? getSlidingWindow(rawData, windowSize)
      : [...rawData]

    const originalCount = processedData.length

    // Apply decimation if needed
    let decimatedData: T[]
    let isDecimated = false

    if (processedData.length > maxPoints) {
      switch (algorithm) {
        case 'lttb':
          decimatedData = lttbDecimation(processedData, maxPoints)
          break
        case 'step':
          const step = Math.ceil(processedData.length / maxPoints)
          decimatedData = stepDecimation(processedData, step)
          break
        case 'minmax':
          decimatedData = minMaxDecimation(processedData, maxPoints)
          break
        case 'smart':
        default:
          decimatedData = smartDecimation(processedData, maxPoints)
      }
      isDecimated = true
    } else {
      decimatedData = processedData
    }

    const compressionRatio = originalCount > 0 
      ? `${(originalCount / decimatedData.length).toFixed(1)}x`
      : '1x'

    return {
      data: decimatedData,
      isDecimated,
      originalCount,
      decimatedCount: decimatedData.length,
      compressionRatio,
    }
  }, [rawData, maxPoints, algorithm, useSlidingWindow, windowSize])

  return result
}

/**
 * Hook to calculate trend between current and initial values
 */
export function useTrend(
  current: number,
  initial: number
): { direction: 'up' | 'down' | 'neutral'; percentage: string } {
  return useMemo(() => calculateTrend(current, initial), [current, initial])
}

/**
 * Hook to format data for Recharts
 */
export function useRechartsData<T extends Record<string, unknown>>(
  data: T[],
  keys: string[]
): Array<Record<string, number | string>> {
  return useMemo(() => {
    return data.map(item => {
      const result: Record<string, number | string> = {}
      
      for (const key of keys) {
        const value = item[key]
        if (typeof value === 'number') {
          result[key] = value
        } else if (typeof value === 'string') {
          result[key] = value
        } else {
          result[key] = 0
        }
      }
      
      return result
    })
  }, [data, keys])
}

/**
 * Hook to get chart statistics
 */
export function useChartStats<T extends DataPoint>(
  data: T[],
  valueKey: string = 'value'
): {
  min: number
  max: number
  avg: number
  current: number
} {
  return useMemo(() => {
    if (data.length === 0) {
      return { min: 0, max: 0, avg: 0, current: 0 }
    }

    const values = data.map(d => ((d as Record<string, unknown>)[valueKey] as number) ?? 0)
    const min = Math.min(...values)
    const max = Math.max(...values)
    const avg = values.reduce((a, b) => a + b, 0) / values.length
    const current = values[values.length - 1]

    return { min, max, avg, current }
  }, [data, valueKey])
}
