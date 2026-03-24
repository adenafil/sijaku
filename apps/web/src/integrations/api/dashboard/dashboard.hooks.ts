import { useQuery } from '@tanstack/react-query';
import {
  getDashboardStats,
  getLatestOptimizationProgress,
  getRoomUtilization,
  getWeeklyDistribution,
  getRecentActivity,
} from './dashboard.api';

const DASHBOARD_KEY = 'dashboard';

export function useDashboardStats() {
  return useQuery({
    queryKey: [DASHBOARD_KEY, 'stats'],
    queryFn: () => getDashboardStats(),
    staleTime: 1000 * 60 * 2,
  });
}

export function useRoomUtilization() {
  return useQuery({
    queryKey: [DASHBOARD_KEY, 'room-utilization'],
    queryFn: () => getRoomUtilization(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useWeeklyDistribution() {
  return useQuery({
    queryKey: [DASHBOARD_KEY, 'weekly-distribution'],
    queryFn: () => getWeeklyDistribution(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useRecentActivity(page = 1, limit = 10) {
  return useQuery({
    queryKey: [DASHBOARD_KEY, 'recent-activity', page, limit],
    queryFn: () => getRecentActivity({ data: { page, limit } }),
  });
}

export function useLatestOptimizationProgress() {
  return useQuery({
    queryKey: [DASHBOARD_KEY, 'optimization-progress'],
    queryFn: () => getLatestOptimizationProgress(),
    staleTime: 1000 * 30,
  });
}
