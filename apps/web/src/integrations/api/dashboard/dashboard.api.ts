import { createServerFn } from '@tanstack/react-start';
import { apiFetchJson, buildQueryString } from '../server-api-client';
import {
  recentActivityInputSchema,
  validateWith,
} from '../server-function-schemas';

import type {
  DashboardOptimizationProgress,
  DashboardStats,
  RecentActivity,
  RoomUtilization,
  WeeklyDistribution,
} from './dashboard.types';

const BASE_URL = '/dashboard';

export const getDashboardStats = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DashboardStats> => {
    return apiFetchJson<DashboardStats>(`${BASE_URL}/stats`, {
      errorMessage: 'Failed to fetch dashboard stats',
    });
  },
);

export const getRoomUtilization = createServerFn({ method: 'GET' }).handler(
  async (): Promise<RoomUtilization> => {
    return apiFetchJson<RoomUtilization>(`${BASE_URL}/room-utilization`, {
      errorMessage: 'Failed to fetch room utilization',
    });
  },
);

export const getWeeklyDistribution = createServerFn({ method: 'GET' }).handler(
  async (): Promise<WeeklyDistribution> => {
    return apiFetchJson<WeeklyDistribution>(`${BASE_URL}/weekly-distribution`, {
      errorMessage: 'Failed to fetch weekly distribution',
    });
  },
);

export const getRecentActivity = createServerFn({ method: 'GET' })
  .validator(validateWith(recentActivityInputSchema))
  .handler(async ({ data }): Promise<RecentActivity> => {
    return apiFetchJson<RecentActivity>(
      `${BASE_URL}/recent-activity${buildQueryString(data)}`,
      { errorMessage: 'Failed to fetch recent activity' },
    );
  });

export const markRecentActivityRead = createServerFn({ method: 'POST' }).handler(
  async (): Promise<{ success: boolean }> => {
    return apiFetchJson<{ success: boolean }>(`${BASE_URL}/recent-activity/mark-read`, {
      errorMessage: 'Failed to mark recent activity as read',
      method: 'POST',
    })
  },
)

export const getLatestOptimizationProgress = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DashboardOptimizationProgress> => {
    return apiFetchJson<DashboardOptimizationProgress>(`${BASE_URL}/optimization-progress`, {
      errorMessage: 'Failed to fetch optimization progress',
    });
  },
);
