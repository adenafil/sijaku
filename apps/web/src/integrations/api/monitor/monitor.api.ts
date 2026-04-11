import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';
import type { SystemMetrics, PerformanceMetrics, OptimizationHistory } from './monitor.types';

const API_URL = process.env.VITE_API_URL || 'http://localhost:3000';

export const getSystemMetrics = createServerFn({ method: 'GET' })
  .handler(async (): Promise<SystemMetrics> => {
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/monitor/system-metrics`, {
      headers: {
        'Cookie': headers.get('cookie') || '',
      },
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch system metrics');
    }

    return response.json();
  });

export const getPerformanceMetrics = createServerFn({ method: 'GET' })
  .handler(async (): Promise<PerformanceMetrics> => {
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/monitor/performance-metrics`, {
      headers: {
        'Cookie': headers.get('cookie') || '',
      },
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch performance metrics');
    }

    return response.json();
  });

export const getOptimizationHistory = createServerFn({ method: 'GET' })
  .handler(async (): Promise<OptimizationHistory> => {
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/monitor/optimization-history`, {
      headers: {
        'Cookie': headers.get('cookie') || '',
      },
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch optimization history');
    }

    return response.json();
  });
