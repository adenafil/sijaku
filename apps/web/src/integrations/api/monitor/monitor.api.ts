import { createServerFn } from '@tanstack/react-start';
import { apiFetchJson } from '../server-api-client';
import type { SystemMetrics, PerformanceMetrics, OptimizationHistory } from './monitor.types';

const BASE_URL = '/monitor';

export const getSystemMetrics = createServerFn({ method: 'GET' })
  .handler(async (): Promise<SystemMetrics> => {
    return apiFetchJson<SystemMetrics>(`${BASE_URL}/system-metrics`, {
      errorMessage: 'Failed to fetch system metrics',
    });
  });

export const getPerformanceMetrics = createServerFn({ method: 'GET' })
  .handler(async (): Promise<PerformanceMetrics> => {
    return apiFetchJson<PerformanceMetrics>(`${BASE_URL}/performance-metrics`, {
      errorMessage: 'Failed to fetch performance metrics',
    });
  });

export const getOptimizationHistory = createServerFn({ method: 'GET' })
  .handler(async (): Promise<OptimizationHistory> => {
    return apiFetchJson<OptimizationHistory>(`${BASE_URL}/optimization-history`, {
      errorMessage: 'Failed to fetch optimization history',
    });
  });
