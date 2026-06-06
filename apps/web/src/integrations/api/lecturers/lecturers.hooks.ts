import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import {
  getLecturers,
  getAllLecturers,
  getLecturerById,
  createLecturer,
  updateLecturer,
  bulkDeleteLecturers,
  deleteLecturer,
  addLecturerUnavailability,
  removeLecturerUnavailability,
  exportLecturers,
} from './lecturers.api';
import type {
  AddLecturerUnavailabilityDto,
  CreateLecturerDto,
  Lecturer,
  LecturerFilters,
  PaginatedLecturers,
  UpdateLecturerDto,
} from './lecturers.types';

const LECTURERS_KEY = 'lecturers';
const ALL_LECTURERS_QUERY_KEY = [LECTURERS_KEY, 'all'] as const;

export function useLecturers(filters?: LecturerFilters) {
  return useQuery<PaginatedLecturers>({
    queryKey: [LECTURERS_KEY, filters],
    queryFn: () => getLecturers({ data: filters }),
    placeholderData: (previousData) => previousData,
    staleTime: 1000 * 60 * 5,
  });
}

// Hook for fetching all lecturers without pagination (for dropdowns)
export function useAllLecturers() {
  return useQuery<Lecturer[]>({
    queryKey: ALL_LECTURERS_QUERY_KEY,
    queryFn: () => getAllLecturers(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useLecturer(id: string) {
  return useQuery({
    queryKey: [LECTURERS_KEY, id],
    queryFn: () => getLecturerById({ data: { id } }),
    enabled: !!id,
  });
}

export function useCreateLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateLecturerDto) => createLecturer({ data: { data } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [LECTURERS_KEY],
        ALL_LECTURERS_QUERY_KEY,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useUpdateLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLecturerDto }) =>
      updateLecturer({ data: { id, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        [LECTURERS_KEY],
        ALL_LECTURERS_QUERY_KEY,
        [LECTURERS_KEY, variables.id],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
      ]);
    },
  });
}

export function useDeleteLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteLecturer({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [LECTURERS_KEY],
        ALL_LECTURERS_QUERY_KEY,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useBulkDeleteLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      bulkDeleteLecturers({ data: { ids } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [LECTURERS_KEY],
        ALL_LECTURERS_QUERY_KEY,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useAddLecturerUnavailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lecturerId, data }: { lecturerId: string; data: AddLecturerUnavailabilityDto }) =>
      addLecturerUnavailability({ data: { lecturerId, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        [LECTURERS_KEY],
        ALL_LECTURERS_QUERY_KEY,
        [LECTURERS_KEY, variables.lecturerId],
      ]);
    },
  });
}

export function useRemoveLecturerUnavailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lecturerId, unavailabilityId }: { lecturerId: string; unavailabilityId: string }) =>
      removeLecturerUnavailability({ data: { lecturerId, unavailabilityId } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        [LECTURERS_KEY],
        ALL_LECTURERS_QUERY_KEY,
        [LECTURERS_KEY, variables.lecturerId],
      ]);
    },
  });
}

export function useExportLecturers() {
  return useMutation({
    mutationFn: () => exportLecturers(),
  });
}
