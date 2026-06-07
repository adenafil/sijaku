import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import { courseKeys } from '../query-keys';
import {
  getCourses,
  getCourseById,
  getCourseByCode,
  createCourse,
  updateCourse,
  bulkDeleteCourses,
  deleteCourse,
  assignLecturer,
  replaceCourseLecturers,
  removeLecturer,
  assignRoom,
  removeRoom,
  exportCourses,
} from './courses.api';
import type {
  AssignLecturerDto,
  AssignRoomDto,
  CourseFilters,
  CreateCourseDto,
  PaginatedCourses,
  ReplaceCourseLecturersDto,
  UpdateCourseDto,
} from './courses.types';

export function useCourses(filters?: CourseFilters) {
  return useQuery<PaginatedCourses>({
    queryKey: courseKeys.list(filters),
    queryFn: () => getCourses({ data: filters }),
    placeholderData: (previousData) => previousData,
    staleTime: 1000 * 60 * 5,
  });
}

export function useCourse(id: string) {
  return useQuery({
    queryKey: courseKeys.detail(id),
    queryFn: () => getCourseById({ data: { id } }),
    enabled: !!id,
  });
}

export function useCourseByCode(code: string, kelas?: string) {
  return useQuery({
    queryKey: courseKeys.byCode(code, kelas),
    queryFn: () => getCourseByCode({ data: { code, kelas } }),
    enabled: !!code,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCourseDto) => createCourse({ data: { data } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCourseDto }) =>
      updateCourse({ data: { id, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        courseKeys.detail(variables.id),
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
      ]);
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteCourse({ data: { id } }),
    retry: false,
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useBulkDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      bulkDeleteCourses({ data: { ids } }),
    retry: false,
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useAssignLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, data }: { courseId: string; data: AssignLecturerDto }) =>
      assignLecturer({ data: { courseId, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        courseKeys.detail(variables.courseId),
      ]);
    },
  });
}

export function useRemoveLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, lecturerId }: { courseId: string; lecturerId: string }) =>
      removeLecturer({ data: { courseId, lecturerId } }),
    retry: false,
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        courseKeys.detail(variables.courseId),
      ]);
    },
  });
}

export function useReplaceCourseLecturers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, data }: { courseId: string; data: ReplaceCourseLecturersDto }) =>
      replaceCourseLecturers({ data: { courseId, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        courseKeys.detail(variables.courseId),
      ]);
    },
  });
}

export function useAssignRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, data }: { courseId: string; data: AssignRoomDto }) =>
      assignRoom({ data: { courseId, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        courseKeys.detail(variables.courseId),
      ]);
    },
  });
}

export function useRemoveRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, roomId }: { courseId: string; roomId: string }) =>
      removeRoom({ data: { courseId, roomId } }),
    retry: false,
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        courseKeys.all,
        courseKeys.detail(variables.courseId),
      ]);
    },
  });
}

export function useExportCourses() {
  return useMutation({
    mutationFn: () => exportCourses(),
  });
}
