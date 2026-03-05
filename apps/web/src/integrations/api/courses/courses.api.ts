import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { Course } from './courses.types';

const BASE_URL = '/courses';

export const getCourses = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data?: { filters?: any } }): Promise<Course[]> => {
    const response = await apiClient.get<Course[]>(BASE_URL, {
      params: data?.filters,
    });
    return response.data;
  });

export const getCourseById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<Course> => {
    const response = await apiClient.get<Course>(`${BASE_URL}/${data.id}`);
    return response.data;
  });

export const getCourseByCode = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { code: string; kelas?: string } }): Promise<Course | Course[]> => {
    const response = await apiClient.get<Course | Course[]>(`${BASE_URL}/code/${data.code}`, {
      params: { kelas: data.kelas },
    });
    return response.data;
  });

export const createCourse = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<Course> => {
    const response = await apiClient.post<Course>(BASE_URL, data.data);
    return response.data;
  });

export const updateCourse = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string; data: any } }): Promise<Course> => {
    const response = await apiClient.put<Course>(`${BASE_URL}/${data.id}`, data.data);
    return response.data;
  });

export const deleteCourse = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.id}`);
  });

export const assignLecturer = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { courseId: string; data: any } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.courseId}/lecturers`, data.data);
  });

export const removeLecturer = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { courseId: string; lecturerId: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.courseId}/lecturers/${data.lecturerId}`);
  });

export const assignRoom = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { courseId: string; data: any } }): Promise<void> => {
    await apiClient.post(`${BASE_URL}/${data.courseId}/rooms`, data.data);
  });

export const removeRoom = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { courseId: string; roomId: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.courseId}/rooms/${data.roomId}`);
  });

export const exportCourses = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Blob> => {
    const response = await apiClient.get(`${BASE_URL}/export`, {
      responseType: 'blob',
    });
    return response.data;
  });
