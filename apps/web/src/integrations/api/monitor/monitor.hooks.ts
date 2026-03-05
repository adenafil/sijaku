import { useQuery } from '@tanstack/react-query';
import {
  getSystemMetrics,
  getPerformanceMetrics,
  getOptimizationHistory,
} from './monitor.api';

const MONITOR_KEY = 'monitor';

export function useSystemMetrics() {
  return useQuery({
    queryKey: [MONITOR_KEY, 'system'],
    queryFn: () => getSystemMetrics(),
    refetchInterval: 10000,
  });
}

export function usePerformanceMetrics() {
  return useQuery({
    queryKey: [MONITOR_KEY, 'performance'],
    queryFn: () => getPerformanceMetrics(),
    refetchInterval: 30000,
  });
}

export function useOptimizationHistory() {
  return useQuery({
    queryKey: [MONITOR_KEY, 'optimization-history'],
    queryFn: () => getOptimizationHistory(),
  });
}
