import { useQuery } from '@tanstack/react-query';
import {
  getSystemMetrics,
  getOptimizationHistory,
} from './monitor.api';
import { INITIAL_ONLY_GLOBAL_PROGRESS_META } from '@/lib/global-progress';

const MONITOR_KEY = 'monitor';

export function useSystemMetrics() {
  return useQuery({
    queryKey: [MONITOR_KEY, 'system'],
    queryFn: () => getSystemMetrics(),
    refetchInterval: 10000,
    meta: INITIAL_ONLY_GLOBAL_PROGRESS_META,
  });
}

export function useOptimizationHistory() {
  return useQuery({
    queryKey: [MONITOR_KEY, 'optimization-history'],
    queryFn: () => getOptimizationHistory(),
  });
}
