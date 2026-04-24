import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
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
      importCourses(file, options),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        ['courses'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useImportLecturers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, options }: { file: File; options?: ImportLecturersOptions }) =>
      importLecturers(file, options),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        ['lecturers'],
        ['lecturers', 'all'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useImportRooms() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ file, options }: { file: File; options?: ImportRoomsOptions }) =>
      importRooms(file, options),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        ['rooms'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useDownloadTemplate() {
  return useMutation({
    mutationFn: (type: 'courses' | 'lecturers' | 'rooms') => downloadTemplate({ data: { type } }),
  });
}
