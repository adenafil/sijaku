import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';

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
      await throwApiError(response, 'Failed to fetch dashboard stats');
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
      await throwApiError(response, 'Failed to fetch room utilization');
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
      await throwApiError(response, 'Failed to fetch weekly distribution');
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
      await throwApiError(response, 'Failed to fetch recent activity');
    }

    return response.json();
  });

export const markRecentActivityRead = createServerFn({ method: 'POST' }).handler(
  async (): Promise<{ success: boolean }> => {
    const response = await fetch(`${API_URL}${BASE_URL}/recent-activity/mark-read`, {
      method: 'POST',
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      await throwApiError(response, 'Failed to mark recent activity as read')
    }

    return response.json()
  },
)

export const getLatestOptimizationProgress = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DashboardOptimizationProgress> => {
    const response = await fetch(`${API_URL}${BASE_URL}/optimization-progress`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch optimization progress');
    }

    return response.json();
  },
);
