import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_ROOM_UTILIZATION_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
  DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import {
  getSchedules,
  getScheduleById,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  bulkCreateSchedules,
  validateWithWorker,
  bulkSaveWithWorker,
  clearOptimizedSchedules,
  exportSchedules,
} from './schedules.api';
import type {
  CreateScheduleDto,
  UpdateScheduleDto,
  ScheduleFilters,
  ValidateWithWorkerDto,
} from './schedules.types';

const SCHEDULES_KEY = 'schedules';
const SCHEDULE_DASHBOARD_QUERY_KEYS = [
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
  DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY,
  DASHBOARD_ROOM_UTILIZATION_QUERY_KEY,
] as const;

export function useSchedules(filters?: ScheduleFilters) {
  return useQuery({
    queryKey: [SCHEDULES_KEY, filters],
    queryFn: () => getSchedules({ data: { filters } }),
    staleTime: 1000 * 60 * 2,
  });
}

export function useSchedule(id: string) {
  return useQuery({
    queryKey: [SCHEDULES_KEY, id],
    queryFn: () => getScheduleById({ data: { id } }),
    enabled: !!id,
  });
}

export function useCreateSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: CreateScheduleDto) => createSchedule({ data: { data: dto } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SCHEDULES_KEY],
        ...SCHEDULE_DASHBOARD_QUERY_KEYS,
      ]);
    },
  });
}

export function useUpdateSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateScheduleDto }) =>
      updateSchedule({ data: { id, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        [SCHEDULES_KEY],
        [SCHEDULES_KEY, variables.id],
        ...SCHEDULE_DASHBOARD_QUERY_KEYS,
      ]);
    },
  });
}

export function useDeleteSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteSchedule({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SCHEDULES_KEY],
        ...SCHEDULE_DASHBOARD_QUERY_KEYS,
      ]);
    },
  });
}

export function useBulkCreateSchedules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: CreateScheduleDto[]) => bulkCreateSchedules({ data: { data: dto } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SCHEDULES_KEY],
        ...SCHEDULE_DASHBOARD_QUERY_KEYS,
      ]);
    },
  });
}

export function useValidateWithWorker() {
  return useMutation({
    mutationFn: (dto: ValidateWithWorkerDto) =>
      validateWithWorker({ data: { data: dto } }),
  });
}

export function useBulkSaveWithWorker() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: ValidateWithWorkerDto) =>
      bulkSaveWithWorker({ data: { data: dto } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SCHEDULES_KEY],
        ...SCHEDULE_DASHBOARD_QUERY_KEYS,
      ]);
    },
  });
}

export function useClearOptimizedSchedules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => clearOptimizedSchedules(),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SCHEDULES_KEY],
        ...SCHEDULE_DASHBOARD_QUERY_KEYS,
      ]);
    },
  });
}

export function useExportSchedules() {
  return useMutation({
    mutationFn: () => exportSchedules(),
  });
}
