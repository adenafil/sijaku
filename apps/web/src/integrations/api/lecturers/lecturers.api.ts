import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';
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

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/lecturers';
export const LECTURERS_EXPORT_ENDPOINT = '/import/lecturers/export';

// Helper to forward cookies from backend to client
function forwardCookies(response: Response) {
  const setCookieHeader = response.headers.get('set-cookie');
  if (setCookieHeader) {
    const resHeaders = getResponseHeaders();
    const cookies = setCookieHeader.split(',');
    cookies.forEach(cookie => {
      resHeaders.append('set-cookie', cookie.trim());
    });
  }
}

// Helper to get auth headers with cookies
function getAuthHeaders() {
  const headers = getRequestHeaders();
  return {
    'Content-Type': 'application/json',
    'Cookie': headers.get('cookie') || '',
    'Origin': 'http://localhost:3000',
  };
}

export const getLecturers = createServerFn({ method: 'GET' })
  .inputValidator((filters?: LecturerFilters) => filters)
  .handler(async ({ data: filters }): Promise<PaginatedLecturers> => {
    const params = new URLSearchParams();

    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));
    if (filters?.search) params.append('search', filters.search);
    if (filters?.prodiId) params.append('prodiId', filters.prodiId);

    const queryString = params.toString();
    const url = `${API_URL}${BASE_URL}${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch lecturers');
    }

    return response.json();
  });

export const getLecturerById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Lecturer> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch lecturer');
    }

    return response.json();
  });

// Get all lecturers without pagination (for dropdowns)
export const getAllLecturers = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Lecturer[]> => {
    const response = await fetch(`${API_URL}${BASE_URL}/all`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch lecturers');
    }

    return response.json();
  });

export const createLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateLecturerDto }) => data)
  .handler(async ({ data }): Promise<Lecturer> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to create lecturer');
    }

    return response.json();
  });

export const updateLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: UpdateLecturerDto }) => data)
  .handler(async ({ data }): Promise<Lecturer> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to update lecturer');
    }

    return response.json();
  });

export const deleteLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to delete lecturer');
    }
  });

export const bulkDeleteLecturers = createServerFn({ method: 'POST' })
  .inputValidator((data: { ids: string[] }) => data)
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    const response = await fetch(`${API_URL}${BASE_URL}/bulk-delete`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to delete lecturers');
    }

    return response.json();
  });

export const addResearchDay = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; data: AddResearchDayDto }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.lecturerId}/research-days`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to add research day');
    }
  });

export const removeResearchDay = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; day: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.lecturerId}/research-days/${data.day}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to remove research day');
    }
  });

export const addPreferredTime = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; data: AddPreferredTimeDto }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.lecturerId}/preferred-times`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to add preferred time');
    }
  });

export const removePreferredTime = createServerFn({ method: 'POST' })
  .inputValidator((data: { lecturerId: string; timeId: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.lecturerId}/preferred-times/${data.timeId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to remove preferred time');
    }
  });

export const exportLecturers = createServerFn({ method: 'GET' })
  .handler(async (): Promise<{ data: string; contentType: string }> => {
    const response = await fetch(`${API_URL}${LECTURERS_EXPORT_ENDPOINT}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to export lecturers');
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const contentType = response.headers.get('content-type') || 'application/octet-stream';

    return { data: base64, contentType };
  });
