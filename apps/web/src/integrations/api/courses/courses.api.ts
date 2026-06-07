import { createServerFn } from '@tanstack/react-start';
import {
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
} from '../server-api-client';
import type {
  AssignLecturerDto,
  AssignRoomDto,
  BulkDeleteResult,
  Course,
  CourseFilters,
  CreateCourseDto,
  PaginatedCourses,
  ReplaceCourseLecturersDto,
  UpdateCourseDto,
} from './courses.types';

const BASE_URL = '/courses';

export const getCourses = createServerFn({ method: 'GET' })
  .inputValidator((filters?: CourseFilters) => filters)
  .handler(async ({ data: filters }): Promise<PaginatedCourses> => {
    return apiFetchJson<PaginatedCourses>(`${BASE_URL}${buildQueryString(filters)}`, {
      errorMessage: 'Failed to fetch courses',
    });
  });

export const getCourseById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch course',
    });
  });

export const getCourseByCode = createServerFn({ method: 'GET' })
  .inputValidator((data: { code: string; kelas?: string }) => data)
  .handler(async ({ data }): Promise<Course | Course[]> => {
    return apiFetchJson<Course | Course[]>(
      `${BASE_URL}/code/${data.code}${buildQueryString({ kelas: data.kelas })}`,
      { errorMessage: 'Failed to fetch course' },
    );
  });

/** Creates a course and forwards backend auth cookies when the API refreshes them. */
export const createCourse = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateCourseDto }) => data)
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(BASE_URL, {
      errorMessage: 'Failed to create course',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

/** Updates course metadata without changing lecturer or room assignments. */
export const updateCourse = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: UpdateCourseDto }) => data)
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update course',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteCourse = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete course',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const bulkDeleteCourses = createServerFn({ method: 'POST' })
  .inputValidator((data: { ids: string[] }) => data)
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    return apiFetchJson<BulkDeleteResult>(`${BASE_URL}/bulk-delete`, {
      errorMessage: 'Failed to delete courses',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data),
    });
  });

export const assignLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; data: AssignLecturerDto }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/lecturers`, {
      errorMessage: 'Failed to assign lecturer',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const replaceCourseLecturers = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; data: ReplaceCourseLecturersDto }) => data)
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(`${BASE_URL}/${data.courseId}/lecturers`, {
      errorMessage: 'Failed to replace lecturers',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const removeLecturer = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; lecturerId: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/lecturers/${data.lecturerId}`, {
      errorMessage: 'Failed to remove lecturer',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const assignRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; data: AssignRoomDto }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/rooms`, {
      errorMessage: 'Failed to assign room',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const removeRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { courseId: string; roomId: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/rooms/${data.roomId}`, {
      errorMessage: 'Failed to remove room',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const exportCourses = createServerFn({ method: 'GET' })
  .handler(async (): Promise<{ data: string; contentType: string }> => {
    return apiFetchBlobAsBase64('/import/courses/export', {
      errorMessage: 'Failed to export courses',
    });
  });
