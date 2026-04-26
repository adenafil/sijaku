import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDashboardStats,
  getLatestOptimizationProgress,
  markRecentActivityRead,
  getRoomUtilization,
  getWeeklyDistribution,
  getRecentActivity,
} from './dashboard.api';
import { dashboardKeys } from '../query-keys';

export const DASHBOARD_KEY = 'dashboard';
export const DASHBOARD_RECENT_ACTIVITY_QUERY_KEY = dashboardKeys.recentActivity();
export const DASHBOARD_STATS_QUERY_KEY = dashboardKeys.stats();
export const DASHBOARD_ROOM_UTILIZATION_QUERY_KEY = dashboardKeys.roomUtilization();
export const DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY = dashboardKeys.weeklyDistribution();

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: () => getDashboardStats(),
    staleTime: 1000 * 60 * 2,
  });
}

export function useRoomUtilization() {
  return useQuery({
    queryKey: dashboardKeys.roomUtilization(),
    queryFn: () => getRoomUtilization(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useWeeklyDistribution() {
  return useQuery({
    queryKey: dashboardKeys.weeklyDistribution(),
    queryFn: () => getWeeklyDistribution(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useRecentActivity(page = 1, limit = 10) {
  return useQuery({
    queryKey: dashboardKeys.recentActivity(page, limit),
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
    queryKey: dashboardKeys.latestOptimizationProgress(),
    queryFn: () => getLatestOptimizationProgress(),
    staleTime: 1000 * 30,
  });
}
