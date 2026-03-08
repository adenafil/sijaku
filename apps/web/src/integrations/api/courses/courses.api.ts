import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import type { Course, PaginatedCourses, CourseFilters } from './courses.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/courses';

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

export const getCourses = createServerFn({ method: 'GET' })
  .inputValidator((filters?: CourseFilters) => filters)
  .handler(async ({ data: filters }): Promise<PaginatedCourses> => {
    const params = new URLSearchParams();

    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));
    if (filters?.search) params.append('search', filters.search);
    if (filters?.prodiId) params.append('prodiId', filters.prodiId);
    if (filters?.jenis) params.append('jenis', filters.jenis);
    if (filters?.classType) params.append('classType', filters.classType);

    const queryString = params.toString();
    const url = `${API_URL}${BASE_URL}${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to fetch courses' }));
      throw new Error(error.message || 'Failed to fetch courses');
    }

    return response.json();
  });

export const getCourseById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Course> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to fetch course' }));
      throw new Error(error.message || 'Failed to fetch course');
    }

    return response.json();
  });

export const getCourseByCode = createServerFn({ method: 'GET' })
  .inputValidator((data: { code: string; kelas?: string }) => data)
  .handler(async ({ data }): Promise<Course | Course[]> => {
    const url = new URL(`${API_URL}${BASE_URL}/code/${data.code}`);
    if (data.kelas) {
      url.searchParams.append('kelas', data.kelas);
    }

    const response = await fetch(url.toString(), {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to fetch course' }));
      throw new Error(error.message || 'Failed to fetch course');
    }

    return response.json();
  });

export const createCourse = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: any }) => data)
  .handler(async ({ data }): Promise<Course> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to create course' }));
      throw new Error(error.message || 'Failed to create course');
    }

    return response.json();
  });

export const updateCourse = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: any }) => data)
  .handler(async ({ data }): Promise<Course> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to update course' }));
      throw new Error(error.message || 'Failed to update course');
    }

    return response.json();
  });

export const deleteCourse = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to delete course' }));
      throw new Error(error.message || 'Failed to delete course');
    }
  });

export const assignLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; data: any }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.courseId}/lecturers`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to assign lecturer' }));
      throw new Error(error.message || 'Failed to assign lecturer');
    }
  });

export const removeLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; lecturerId: string; lecturerType: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const url = new URL(`${API_URL}${BASE_URL}/${data.courseId}/lecturers/${data.lecturerId}`);
    url.searchParams.append('type', data.lecturerType);
    
    const response = await fetch(url.toString(), {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to remove lecturer' }));
      throw new Error(error.message || 'Failed to remove lecturer');
    }
  });

export const assignRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; data: any }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.courseId}/rooms`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to assign room' }));
      throw new Error(error.message || 'Failed to assign room');
    }
  });

export const removeRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; roomId: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.courseId}/rooms/${data.roomId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to remove room' }));
      throw new Error(error.message || 'Failed to remove room');
    }
  });

export const exportCourses = createServerFn({ method: 'GET' })
  .handler(async (): Promise<{ data: string; contentType: string }> => {
    const response = await fetch(`${API_URL}${BASE_URL}/export`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to export courses' }));
      throw new Error(error.message || 'Failed to export courses');
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const contentType = response.headers.get('content-type') || 'application/octet-stream';

    return { data: base64, contentType };
  });
