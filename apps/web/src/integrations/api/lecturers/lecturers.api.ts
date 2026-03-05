import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { Lecturer } from './lecturers.types';

const BASE_URL = '/lecturers';

export const getLecturers = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Lecturer[]> => {
    const response = await apiClient.get<Lecturer[]>(BASE_URL);
    return response.data;
  });

export const getLecturerById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<Lecturer> => {
    const response = await apiClient.get<Lecturer>(`${BASE_URL}/${data.id}`);
    return response.data;
  });

export const createLecturer = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<Lecturer> => {
    const response = await apiClient.post<Lecturer>(BASE_URL, data.data);
    return response.data;
  });

export const updateLecturer = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string; data: any } }): Promise<Lecturer> => {
    const response = await apiClient.put<Lecturer>(`${BASE_URL}/${data.id}`, data.data);
    return response.data;
  });

export const deleteLecturer = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.id}`);
  });

export const addResearchDay = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { lecturerId: string; data: any } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.lecturerId}/research-days`, data.data);
  });

export const removeResearchDay = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { lecturerId: string; dayId: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.lecturerId}/research-days/${data.dayId}`);
  });

export const addPreferredTime = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { lecturerId: string; data: any } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.lecturerId}/preferred-times`, data.data);
  });

export const removePreferredTime = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { lecturerId: string; timeId: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.lecturerId}/preferred-times/${data.timeId}`);
  });

export const exportLecturers = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Blob> => {
    const response = await apiClient.get(`${BASE_URL}/export`, {
      responseType: 'blob',
    });
    return response.data;
  });
