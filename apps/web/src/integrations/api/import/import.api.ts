import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { ImportResult } from './import.types';

const BASE_URL = '/import';

export const importCourses = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { file: any; options?: any } }): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', data.file);
    if (data.options?.overwrite !== undefined) {
      formData.append('overwrite', String(data.options.overwrite));
    }

    const response = await apiClient.post<ImportResult>(`${BASE_URL}/courses`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  });

export const importLecturers = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { file: any; options?: any } }): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', data.file);
    if (data.options?.overwrite !== undefined) {
      formData.append('overwrite', String(data.options.overwrite));
    }

    const response = await apiClient.post<ImportResult>(`${BASE_URL}/lecturers`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  });

export const importRooms = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { file: any; options?: any } }): Promise<ImportResult> => {
    const formData = new FormData();
    formData.append('file', data.file);
    if (data.options?.overwrite !== undefined) {
      formData.append('overwrite', String(data.options.overwrite));
    }

    const response = await apiClient.post<ImportResult>(`${BASE_URL}/rooms`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  });

export const downloadTemplate = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { type: 'courses' | 'lecturers' | 'rooms' } }): Promise<Blob> => {
    const response = await apiClient.get(`${BASE_URL}/template/${data.type}`, {
      responseType: 'blob',
    });
    return response.data;
  });
