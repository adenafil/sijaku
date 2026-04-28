import { createServerFn } from '@tanstack/react-start';
import {
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
} from '../server-api-client';
import type {
  AddPreferredTimeDto,
  AddResearchDayDto,
  BulkDeleteResult,
  CreateLecturerDto,
  Lecturer,
  LecturerFilters,
  PaginatedLecturers,
  UpdateLecturerDto,
} from './lecturers.types';

const BASE_URL = '/lecturers';
export const LECTURERS_EXPORT_ENDPOINT = '/import/lecturers/export';

export const getLecturers = createServerFn({ method: 'GET' })
  .inputValidator((filters?: LecturerFilters) => filters)
  .handler(async ({ data: filters }): Promise<PaginatedLecturers> => {
    return apiFetchJson<PaginatedLecturers>(
      `${BASE_URL}${buildQueryString(filters)}`,
      { errorMessage: 'Failed to fetch lecturers' },
    );
  });

export const getLecturerById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Lecturer> => {
    return apiFetchJson<Lecturer>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch lecturer',
    });
  });

// Get all lecturers without pagination (for dropdowns)
export const getAllLecturers = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Lecturer[]> => {
    return apiFetchJson<Lecturer[]>(`${BASE_URL}/all`, {
      errorMessage: 'Failed to fetch lecturers',
    });
  });

export const createLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateLecturerDto }) => data)
  .handler(async ({ data }): Promise<Lecturer> => {
    return apiFetchJson<Lecturer>(BASE_URL, {
      errorMessage: 'Failed to create lecturer',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const updateLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: UpdateLecturerDto }) => data)
  .handler(async ({ data }): Promise<Lecturer> => {
    return apiFetchJson<Lecturer>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update lecturer',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete lecturer',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const bulkDeleteLecturers = createServerFn({ method: 'POST' })
  .inputValidator((data: { ids: string[] }) => data)
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    return apiFetchJson<BulkDeleteResult>(`${BASE_URL}/bulk-delete`, {
      errorMessage: 'Failed to delete lecturers',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data),
    });
  });

export const addResearchDay = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; data: AddResearchDayDto }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.lecturerId}/research-days`, {
      errorMessage: 'Failed to add research day',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const removeResearchDay = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; day: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.lecturerId}/research-days/${data.day}`, {
      errorMessage: 'Failed to remove research day',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const addPreferredTime = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; data: AddPreferredTimeDto }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.lecturerId}/preferred-times`, {
      errorMessage: 'Failed to add preferred time',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const removePreferredTime = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; timeId: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.lecturerId}/preferred-times/${data.timeId}`, {
      errorMessage: 'Failed to remove preferred time',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const exportLecturers = createServerFn({ method: 'GET' })
  .handler(async (): Promise<{ data: string; contentType: string }> => {
    return apiFetchBlobAsBase64(LECTURERS_EXPORT_ENDPOINT, {
      errorMessage: 'Failed to export lecturers',
    });
  });
