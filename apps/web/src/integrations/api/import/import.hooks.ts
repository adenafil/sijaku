import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  importCourses,
  importLecturers,
  importRooms,
  downloadTemplate,
} from './import.api';
import type { ImportCoursesOptions, ImportLecturersOptions, ImportRoomsOptions } from './import.types';

export function useImportCourses() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, options }: { file: File; options?: ImportCoursesOptions }) =>
      importCourses({ data: { file, options } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

export function useImportLecturers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, options }: { file: File; options?: ImportLecturersOptions }) =>
      importLecturers({ data: { file, options } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lecturers'] });
    },
  });
}

export function useImportRooms() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, options }: { file: File; options?: ImportRoomsOptions }) =>
      importRooms({ data: { file, options } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
    },
  });
}

export function useDownloadTemplate() {
  return useMutation({
    mutationFn: (type: 'courses' | 'lecturers' | 'rooms') => downloadTemplate({ data: { type } }),
  });
}
