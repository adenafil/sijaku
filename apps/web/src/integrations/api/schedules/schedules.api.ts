import { createServerFn } from '@tanstack/react-start';
import {
  apiFetchJson,
  apiFetchText,
  buildQueryString,
} from '../server-api-client';
import type {
  Schedule,
  ScheduleFilters,
  CreateScheduleDto,
  UpdateScheduleDto,
  ValidateWithWorkerDto,
  WorkerConstraintValidationResult,
  BulkSaveWithWorkerResult,
} from './schedules.types';

const BASE_URL = '/schedules';

export const getSchedules = createServerFn({ method: 'GET' })
  .inputValidator((data?: { filters?: ScheduleFilters }) => data)
  .handler(async ({ data }): Promise<Schedule[]> => {
    return apiFetchJson<Schedule[]>(`${BASE_URL}${buildQueryString(data?.filters)}`, {
      errorMessage: 'Failed to fetch schedules',
    });
  });

export const getScheduleById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Schedule> => {
    return apiFetchJson<Schedule>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch schedule',
    });
  });

/** Creates a schedule entry through the backend schedule API. */
export const createSchedule = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateScheduleDto }) => data)
  .handler(async ({ data }): Promise<Schedule> => {
    return apiFetchJson<Schedule>(BASE_URL, {
      errorMessage: 'Failed to create schedule',
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

/** Updates schedule placement fields used by manual timetable edits. */
export const updateSchedule = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: UpdateScheduleDto }) => data)
  .handler(async ({ data }): Promise<Schedule> => {
    return apiFetchJson<Schedule>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update schedule',
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteSchedule = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete schedule',
      method: 'DELETE',
    });
  });

export const bulkCreateSchedules = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateScheduleDto[] }) => data)
  .handler(async ({ data }): Promise<Schedule[]> => {
    return apiFetchJson<Schedule[]>(`${BASE_URL}/bulk-create`, {
      errorMessage: 'Failed to bulk create schedules',
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

/**
 * Sends draft schedule changes to the worker-backed constraint checker without
 * persisting them. This is the schedule editor's main validation boundary.
 */
export const validateWithWorker = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: ValidateWithWorkerDto }) => data)
  .handler(async ({ data }): Promise<WorkerConstraintValidationResult> => {
    return apiFetchJson<WorkerConstraintValidationResult>(`${BASE_URL}/validate-with-worker`, {
      errorMessage: 'Failed to validate constraints',
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const bulkSaveWithWorker = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: ValidateWithWorkerDto }) => data)
  .handler(async ({ data }): Promise<BulkSaveWithWorkerResult> => {
    return apiFetchJson<BulkSaveWithWorkerResult>(`${BASE_URL}/bulk-save-with-worker`, {
      errorMessage: 'Failed to save schedule draft',
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const clearOptimizedSchedules = createServerFn({ method: 'POST' })
  .handler(async (): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/optimized/clear`, {
      errorMessage: 'Failed to clear schedules',
      method: 'DELETE',
    });
  });

export const exportSchedules = createServerFn({ method: 'GET' })
  .handler(async (): Promise<string> => {
    return apiFetchText(`${BASE_URL}/export`, {
      errorMessage: 'Failed to export schedules',
    });
  });
