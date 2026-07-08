import { createServerFn } from '@tanstack/react-start';
import {
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
} from '../server-api-client';
import {
  assignLecturerInputSchema,
  assignRoomInputSchema,
  bulkDeleteInputSchema,
  courseFiltersSchema,
  createCourseInputSchema,
  getCourseByCodeInputSchema,
  idInputSchema,
  removeLecturerInputSchema,
  removeRoomInputSchema,
  replaceCourseLecturersInputSchema,
  updateCourseInputSchema,
  validateWith,
} from '../server-function-schemas';
import type {
  BulkDeleteResult,
  Course,
  CourseFilters,
  PaginatedCourses,
} from './courses.types';

const BASE_URL = '/courses';

export const getCourses = createServerFn({ method: 'GET' })
  .validator(validateWith<CourseFilters | undefined>(courseFiltersSchema))
  .handler(async ({ data: filters }): Promise<PaginatedCourses> => {
    return apiFetchJson<PaginatedCourses>(`${BASE_URL}${buildQueryString(filters)}`, {
      errorMessage: 'Failed to fetch courses',
    });
  });

export const getCourseById = createServerFn({ method: 'GET' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch course',
    });
  });

export const getCourseByCode = createServerFn({ method: 'GET' })
  .validator(validateWith(getCourseByCodeInputSchema))
  .handler(async ({ data }): Promise<Course | Course[]> => {
    return apiFetchJson<Course | Course[]>(
      `${BASE_URL}/code/${data.code}${buildQueryString({ kelas: data.kelas })}`,
      { errorMessage: 'Failed to fetch course' },
    );
  });

/** Creates a course and forwards backend auth cookies when the API refreshes them. */
export const createCourse = createServerFn({ method: 'POST' })
  .validator(validateWith(createCourseInputSchema))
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
  .validator(validateWith(updateCourseInputSchema))
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update course',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteCourse = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete course',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const bulkDeleteCourses = createServerFn({ method: 'POST' })
  .validator(validateWith(bulkDeleteInputSchema))
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    return apiFetchJson<BulkDeleteResult>(`${BASE_URL}/bulk-delete`, {
      errorMessage: 'Failed to delete courses',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data),
    });
  });

export const assignLecturer = createServerFn({ method: 'POST' })
  .validator(validateWith(assignLecturerInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/lecturers`, {
      errorMessage: 'Failed to assign lecturer',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const replaceCourseLecturers = createServerFn({ method: 'POST' })
  .validator(validateWith(replaceCourseLecturersInputSchema))
  .handler(async ({ data }): Promise<Course> => {
    return apiFetchJson<Course>(`${BASE_URL}/${data.courseId}/lecturers`, {
      errorMessage: 'Failed to replace lecturers',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const removeLecturer = createServerFn({ method: 'POST' })
  .validator(validateWith(removeLecturerInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/lecturers/${data.lecturerId}`, {
      errorMessage: 'Failed to remove lecturer',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const assignRoom = createServerFn({ method: 'POST' })
  .validator(validateWith(assignRoomInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.courseId}/rooms`, {
      errorMessage: 'Failed to assign room',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const removeRoom = createServerFn({ method: 'POST' })
  .validator(validateWith(removeRoomInputSchema))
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
