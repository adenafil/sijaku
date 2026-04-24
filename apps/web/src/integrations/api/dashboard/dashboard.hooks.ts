import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDashboardStats,
  getLatestOptimizationProgress,
  markRecentActivityRead,
  getRoomUtilization,
  getWeeklyDistribution,
  getRecentActivity,
} from './dashboard.api';

export const DASHBOARD_KEY = 'dashboard';
export const DASHBOARD_RECENT_ACTIVITY_QUERY_KEY = [
  DASHBOARD_KEY,
  'recent-activity',
] as const;
export const DASHBOARD_STATS_QUERY_KEY = [DASHBOARD_KEY, 'stats'] as const;
export const DASHBOARD_ROOM_UTILIZATION_QUERY_KEY = [
  DASHBOARD_KEY,
  'room-utilization',
] as const;
export const DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY = [
  DASHBOARD_KEY,
  'weekly-distribution',
] as const;

export function useDashboardStats() {
  return useQuery({
    queryKey: DASHBOARD_STATS_QUERY_KEY,
    queryFn: () => getDashboardStats(),
    staleTime: 1000 * 60 * 2,
  });
}

export function useRoomUtilization() {
  return useQuery({
    queryKey: DASHBOARD_ROOM_UTILIZATION_QUERY_KEY,
    queryFn: () => getRoomUtilization(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useWeeklyDistribution() {
  return useQuery({
    queryKey: DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY,
    queryFn: () => getWeeklyDistribution(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useRecentActivity(page = 1, limit = 10) {
  return useQuery({
    queryKey: [...DASHBOARD_RECENT_ACTIVITY_QUERY_KEY, page, limit],
    queryFn: () => getRecentActivity({ data: { page, limit } }),
  });
}

export function useMarkRecentActivityRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => markRecentActivityRead(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
      })
    },
  })
}

export function useLatestOptimizationProgress() {
  return useQuery({
    queryKey: [DASHBOARD_KEY, 'optimization-progress'],
    queryFn: () => getLatestOptimizationProgress(),
    staleTime: 1000 * 30,
  });
}
