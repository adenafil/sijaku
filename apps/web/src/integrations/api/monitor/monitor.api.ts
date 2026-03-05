import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { SystemMetrics, PerformanceMetrics, OptimizationHistory } from './monitor.types';

const BASE_URL = '/monitor';

export const getSystemMetrics = createServerFn({ method: 'GET' })
  .handler(async (): Promise<SystemMetrics> => {
    const response = await apiClient.get<SystemMetrics>(`${BASE_URL}/system-metrics`);
    return response.data;
  });

export const getPerformanceMetrics = createServerFn({ method: 'GET' })
  .handler(async (): Promise<PerformanceMetrics> => {
    const response = await apiClient.get<PerformanceMetrics>(`${BASE_URL}/performance-metrics`);
    return response.data;
  });

export const getOptimizationHistory = createServerFn({ method: 'GET' })
  .handler(async (): Promise<OptimizationHistory> => {
    const response = await apiClient.get<OptimizationHistory>(`${BASE_URL}/optimization-history`);
    return response.data;
  });
