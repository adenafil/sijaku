import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';
import type {
  Schedule,
  ScheduleFilters,
  ValidateWithWorkerDto,
  WorkerConstraintValidationResult,
  BulkSaveWithWorkerResult,
} from './schedules.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/schedules';

function getAuthHeaders() {
  const headers = getRequestHeaders();
  return {
    'Content-Type': 'application/json',
    'Cookie': headers.get('cookie') || '',
  };
}

export const getSchedules = createServerFn({ method: 'GET' })
  .inputValidator((data?: { filters?: ScheduleFilters }) => data)
  .handler(async ({ data }): Promise<Schedule[]> => {
    const params = new URLSearchParams();
    if (data?.filters) {
      for (const [key, value] of Object.entries(data.filters)) {
        if (value !== undefined && value !== null) {
          params.append(key, String(value));
        }
      }
    }
    const queryString = params.toString();
    const url = `${API_URL}${BASE_URL}${queryString ? `?${queryString}` : ''}`;
    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch schedules');
    }
    return response.json();
  });

export const getScheduleById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Schedule> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch schedule');
    }
    return response.json();
  });

export const createSchedule = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: any }) => data)
  .handler(async ({ data }): Promise<Schedule> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to create schedule');
    }
    return response.json();
  });

export const updateSchedule = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: any }) => data)
  .handler(async ({ data }): Promise<Schedule> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to update schedule');
    }
    return response.json();
  });

export const deleteSchedule = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to delete schedule');
    }
  });

export const bulkCreateSchedules = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: any[] }) => data)
  .handler(async ({ data }): Promise<Schedule[]> => {
    const response = await fetch(`${API_URL}${BASE_URL}/bulk-create`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to bulk create schedules');
    }
    return response.json();
  });

export const validateWithWorker = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: ValidateWithWorkerDto }) => data)
  .handler(async ({ data }): Promise<WorkerConstraintValidationResult> => {
    const response = await fetch(`${API_URL}${BASE_URL}/validate-with-worker`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to validate constraints');
    }
    return response.json();
  });

export const bulkSaveWithWorker = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: ValidateWithWorkerDto }) => data)
  .handler(async ({ data }): Promise<BulkSaveWithWorkerResult> => {
    const response = await fetch(`${API_URL}${BASE_URL}/bulk-save-with-worker`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to save schedule draft');
    }
    return response.json();
  });

export const clearOptimizedSchedules = createServerFn({ method: 'POST' })
  .handler(async (): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/optimized/clear`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to clear schedules');
    }
  });

export const exportSchedules = createServerFn({ method: 'GET' })
  .handler(async (): Promise<any> => {
    const response = await fetch(`${API_URL}${BASE_URL}/export`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      await throwApiError(response, 'Failed to export schedules');
    }
    return response.text();
  });
