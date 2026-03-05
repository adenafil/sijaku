import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { DashboardStats, RoomUtilization, WeeklyDistribution, RecentActivity } from './dashboard.types';

const BASE_URL = '/dashboard';

export const getDashboardStats = createServerFn({ method: 'GET' })
  .handler(async (): Promise<DashboardStats> => {
    const response = await apiClient.get<DashboardStats>(`${BASE_URL}/stats`);
    return response.data;
  });

export const getRoomUtilization = createServerFn({ method: 'GET' })
  .handler(async (): Promise<RoomUtilization> => {
    const response = await apiClient.get<RoomUtilization>(`${BASE_URL}/room-utilization`);
    return response.data;
  });

export const getWeeklyDistribution = createServerFn({ method: 'GET' })
  .handler(async (): Promise<WeeklyDistribution> => {
    const response = await apiClient.get<WeeklyDistribution>(`${BASE_URL}/weekly-distribution`);
    return response.data;
  });

export const getRecentActivity = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data?: { page?: number; limit?: number } }): Promise<RecentActivity> => {
    const response = await apiClient.get<RecentActivity>(`${BASE_URL}/recent-activity`, {
      params: { page: data?.page, limit: data?.limit },
    });
    return response.data;
  });
