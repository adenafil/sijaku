import { createServerFn } from '@tanstack/react-start';
import {
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
} from '../server-api-client';
import {
  bulkDeleteInputSchema,
  createLecturerInputSchema,
  idInputSchema,
  lecturerFiltersSchema,
  lecturerUnavailabilityInputSchema,
  removeLecturerUnavailabilityInputSchema,
  updateLecturerInputSchema,
  validateWith,
} from '../server-function-schemas';
import type {
  BulkDeleteResult,
  Lecturer,
  LecturerFilters,
  PaginatedLecturers,
} from './lecturers.types';

const BASE_URL = '/lecturers';
export const LECTURERS_EXPORT_ENDPOINT = '/import/lecturers/export';

export const getLecturers = createServerFn({ method: 'GET' })
  .validator(validateWith<LecturerFilters | undefined>(lecturerFiltersSchema))
  .handler(async ({ data: filters }): Promise<PaginatedLecturers> => {
    return apiFetchJson<PaginatedLecturers>(
      `${BASE_URL}${buildQueryString(filters)}`,
      { errorMessage: 'Failed to fetch lecturers' },
    );
  });

export const getLecturerById = createServerFn({ method: 'GET' })
  .validator(validateWith(idInputSchema))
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
  .validator(validateWith(createLecturerInputSchema))
  .handler(async ({ data }): Promise<Lecturer> => {
    return apiFetchJson<Lecturer>(BASE_URL, {
      errorMessage: 'Failed to create lecturer',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const updateLecturer = createServerFn({ method: 'POST' })
  .validator(validateWith(updateLecturerInputSchema))
  .handler(async ({ data }): Promise<Lecturer> => {
    return apiFetchJson<Lecturer>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update lecturer',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteLecturer = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete lecturer',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const bulkDeleteLecturers = createServerFn({ method: 'POST' })
  .validator(validateWith(bulkDeleteInputSchema))
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    return apiFetchJson<BulkDeleteResult>(`${BASE_URL}/bulk-delete`, {
      errorMessage: 'Failed to delete lecturers',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data),
    });
  });

export const addLecturerUnavailability = createServerFn({ method: 'POST' })
  .validator(validateWith(lecturerUnavailabilityInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.lecturerId}/unavailability`, {
      errorMessage: 'Failed to add unavailability',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const removeLecturerUnavailability = createServerFn({ method: 'POST' })
  .validator(validateWith(removeLecturerUnavailabilityInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.lecturerId}/unavailability/${data.unavailabilityId}`, {
      errorMessage: 'Failed to remove unavailability',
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
