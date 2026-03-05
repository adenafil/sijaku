import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import type { ImportResult } from './import.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/import';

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
    'Cookie': headers.get('cookie') || '',
    'Origin': 'http://localhost:3000',
  };
}

// Helper to convert base64 to Blob
function base64ToBlob(base64: string, contentType: string = 'application/octet-stream'): Blob {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: contentType });
}

export const importCourses = createServerFn({ method: 'POST' })
  .inputValidator((data: { fileData: string; filename: string; contentType: string; options?: any }) => data)
  .handler(async ({ data }): Promise<ImportResult> => {
    const blob = base64ToBlob(data.fileData, data.contentType);
    const file = new File([blob], data.filename, { type: data.contentType });
    
    const formData = new FormData();
    formData.append('file', file);
    if (data.options?.overwrite !== undefined) {
      formData.append('overwrite', String(data.options.overwrite));
    }

    const response = await fetch(`${API_URL}${BASE_URL}/courses`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to import courses' }));
      throw new Error(error.message || 'Failed to import courses');
    }

    return response.json();
  });

export const importLecturers = createServerFn({ method: 'POST' })
  .inputValidator((data: { fileData: string; filename: string; contentType: string; options?: any }) => data)
  .handler(async ({ data }): Promise<ImportResult> => {
    const blob = base64ToBlob(data.fileData, data.contentType);
    const file = new File([blob], data.filename, { type: data.contentType });
    
    const formData = new FormData();
    formData.append('file', file);
    if (data.options?.overwrite !== undefined) {
      formData.append('overwrite', String(data.options.overwrite));
    }

    const response = await fetch(`${API_URL}${BASE_URL}/lecturers`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to import lecturers' }));
      throw new Error(error.message || 'Failed to import lecturers');
    }

    return response.json();
  });

export const importRooms = createServerFn({ method: 'POST' })
  .inputValidator((data: { fileData: string; filename: string; contentType: string; options?: any }) => data)
  .handler(async ({ data }): Promise<ImportResult> => {
    const blob = base64ToBlob(data.fileData, data.contentType);
    const file = new File([blob], data.filename, { type: data.contentType });
    
    const formData = new FormData();
    formData.append('file', file);
    if (data.options?.overwrite !== undefined) {
      formData.append('overwrite', String(data.options.overwrite));
    }

    const response = await fetch(`${API_URL}${BASE_URL}/rooms`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to import rooms' }));
      throw new Error(error.message || 'Failed to import rooms');
    }

    return response.json();
  });

export const downloadTemplate = createServerFn({ method: 'GET' })
  .inputValidator((data: { type: 'courses' | 'lecturers' | 'rooms' }) => data)
  .handler(async ({ data }): Promise<{ data: string; contentType: string; filename: string }> => {
    const response = await fetch(`${API_URL}${BASE_URL}/template/${data.type}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to download template' }));
      throw new Error(error.message || 'Failed to download template');
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const filename = response.headers.get('content-disposition')?.match(/filename="?([^"]+)"?/)?.[1] || `${data.type}-template.xlsx`;

    return { data: base64, contentType, filename };
  });
