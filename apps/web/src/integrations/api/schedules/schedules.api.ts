import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { Schedule, ConflictResult } from './schedules.types';

const BASE_URL = '/schedules';

export const getSchedules = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data?: { filters?: any } }): Promise<Schedule[]> => {
    const response = await apiClient.get<Schedule[]>(BASE_URL, {
      params: data?.filters,
    });
    return response.data;
  });

export const getScheduleById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<Schedule> => {
    const response = await apiClient.get<Schedule>(`${BASE_URL}/${data.id}`);
    return response.data;
  });

export const createSchedule = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<Schedule> => {
    const response = await apiClient.post<Schedule>(BASE_URL, data.data);
    return response.data;
  });

export const updateSchedule = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string; data: any } }): Promise<Schedule> => {
    const response = await apiClient.put<Schedule>(`${BASE_URL}/${data.id}`, data.data);
    return response.data;
  });

export const deleteSchedule = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.id}`);
  });

export const bulkCreateSchedules = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any[] } }): Promise<Schedule[]> => {
    const response = await apiClient.post<Schedule[]>(`${BASE_URL}/bulk-create`, data.data);
    return response.data;
  });

export const checkConflicts = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<ConflictResult> => {
    const response = await apiClient.post<ConflictResult>(`${BASE_URL}/check-conflicts`, data.data);
    return response.data;
  });

export const clearOptimizedSchedules = createServerFn({ method: 'POST' })
  .handler(async (): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/optimized/clear`);
  });

export const exportSchedules = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Blob> => {
    const response = await apiClient.get(`${BASE_URL}/export`, {
      responseType: 'blob',
    });
    return response.data;
  });
