import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { OptimizationResult, OptimizationProgress, QueueStatus } from './optimization.types';

const BASE_URL = '/optimization';

export const getOptimizations = createServerFn({ method: 'GET' })
  .handler(async (): Promise<OptimizationResult[]> => {
    const response = await apiClient.get<OptimizationResult[]>(BASE_URL);
    return response.data;
  });

export const getOptimizationById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<OptimizationResult> => {
    const response = await apiClient.get<OptimizationResult>(`${BASE_URL}/${data.id}`);
    return response.data;
  });

export const runOptimization = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data?: { data?: any } }): Promise<{ id: string }> => {
    const response = await apiClient.post<{ id: string }>(`${BASE_URL}/run`, data?.data || {});
    return response.data;
  });

export const cancelOptimization = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.id}/cancel`);
  });

export const applyOptimization = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.id}/apply`);
  });

export const retryOptimization = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.id}/retry`);
  });

export const getOptimizationProgress = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<OptimizationProgress> => {
    const response = await apiClient.get<OptimizationProgress>(`${BASE_URL}/${data.id}/progress`);
    return response.data;
  });

export const getQueueStatus = createServerFn({ method: 'GET' })
  .handler(async (): Promise<QueueStatus> => {
    const response = await apiClient.get<QueueStatus>(`${BASE_URL}/queue-status`);
    return response.data;
  });

export const getActiveJobs = createServerFn({ method: 'GET' })
  .handler(async (): Promise<OptimizationResult[]> => {
    const response = await apiClient.get<OptimizationResult[]>(`${BASE_URL}/active-jobs`);
    return response.data;
  });

export const deleteOptimization = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.id}`);
  });

export const exportOptimization = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string; format: 'csv' | 'json' } }): Promise<Blob> => {
    const response = await apiClient.get(`${BASE_URL}/${data.id}/export?format=${data.format}`, {
      responseType: 'blob',
    });
    return response.data;
  });
