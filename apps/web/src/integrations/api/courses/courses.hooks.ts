import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getCourses,
  getCourseById,
  getCourseByCode,
  createCourse,
  updateCourse,
  bulkDeleteCourses,
  deleteCourse,
  assignLecturer,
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
  UpdateCourseDto,
} from './courses.types';

const COURSES_KEY = 'courses';

export function useCourses(filters?: CourseFilters) {
  return useQuery<PaginatedCourses>({
    queryKey: [COURSES_KEY, filters],
    queryFn: () => getCourses({ data: filters }),
    staleTime: 1000 * 60 * 5,
  });
}

export function useCourse(id: string) {
  return useQuery({
    queryKey: [COURSES_KEY, id],
    queryFn: () => getCourseById({ data: { id } }),
    enabled: !!id,
  });
}

export function useCourseByCode(code: string, kelas?: string) {
  return useQuery({
    queryKey: [COURSES_KEY, 'code', code, kelas],
    queryFn: () => getCourseByCode({ data: { code, kelas } }),
    enabled: !!code,
  });
}

export function useCreateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCourseDto) => createCourse({ data: { data } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY] });
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCourseDto }) =>
      updateCourse({ data: { id, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY] });
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY, variables.id] });
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteCourse({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY] });
    },
  });
}

export function useBulkDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      bulkDeleteCourses({ data: { ids } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY] });
    },
  });
}

export function useAssignLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, data }: { courseId: string; data: AssignLecturerDto }) =>
      assignLecturer({ data: { courseId, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY, variables.courseId] });
    },
  });
}

export function useRemoveLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, lecturerId, lecturerType }: { courseId: string; lecturerId: string; lecturerType: string }) =>
      removeLecturer({ data: { courseId, lecturerId, lecturerType } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY, variables.courseId] });
    },
  });
}

export function useAssignRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, data }: { courseId: string; data: AssignRoomDto }) =>
      assignRoom({ data: { courseId, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY, variables.courseId] });
    },
  });
}

export function useRemoveRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ courseId, roomId }: { courseId: string; roomId: string }) =>
      removeRoom({ data: { courseId, roomId } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [COURSES_KEY, variables.courseId] });
    },
  });
}

export function useExportCourses() {
  return useMutation({
    mutationFn: () => exportCourses(),
  });
}
