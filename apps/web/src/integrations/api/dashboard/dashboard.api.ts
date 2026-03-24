import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';

import type {
  DashboardOptimizationProgress,
  DashboardStats,
  RecentActivity,
  RoomUtilization,
  WeeklyDistribution,
} from './dashboard.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/dashboard';

function getAuthHeaders() {
  const headers = getRequestHeaders();
  return {
    'Content-Type': 'application/json',
    Cookie: headers.get('cookie') || '',
  };
}

export const getDashboardStats = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DashboardStats> => {
    const response = await fetch(`${API_URL}${BASE_URL}/stats`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch dashboard stats' }));
      throw new Error(error.message || 'Failed to fetch dashboard stats');
    }

    return response.json();
  },
);

export const getRoomUtilization = createServerFn({ method: 'GET' }).handler(
  async (): Promise<RoomUtilization> => {
    const response = await fetch(`${API_URL}${BASE_URL}/room-utilization`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch room utilization' }));
      throw new Error(error.message || 'Failed to fetch room utilization');
    }

    return response.json();
  },
);

export const getWeeklyDistribution = createServerFn({ method: 'GET' }).handler(
  async (): Promise<WeeklyDistribution> => {
    const response = await fetch(`${API_URL}${BASE_URL}/weekly-distribution`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch weekly distribution' }));
      throw new Error(error.message || 'Failed to fetch weekly distribution');
    }

    return response.json();
  },
);

export const getRecentActivity = createServerFn({ method: 'GET' })
  .inputValidator((data?: { page?: number; limit?: number }) => data)
  .handler(async ({ data }): Promise<RecentActivity> => {
    const params = new URLSearchParams();
    if (data?.page) params.set('page', String(data.page));
    if (data?.limit) params.set('limit', String(data.limit));

    const response = await fetch(
      `${API_URL}${BASE_URL}/recent-activity${params.toString() ? `?${params.toString()}` : ''}`,
      {
        headers: getAuthHeaders(),
      },
    );

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch recent activity' }));
      throw new Error(error.message || 'Failed to fetch recent activity');
    }

    return response.json();
  });

export const getLatestOptimizationProgress = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DashboardOptimizationProgress> => {
    const response = await fetch(`${API_URL}${BASE_URL}/optimization-progress`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch optimization progress' }));
      throw new Error(error.message || 'Failed to fetch optimization progress');
    }

    return response.json();
  },
);
