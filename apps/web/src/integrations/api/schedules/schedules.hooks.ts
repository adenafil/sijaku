import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY] });
    },
  });
}

export function useUpdateSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateScheduleDto }) =>
      updateSchedule({ data: { id, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY] });
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY, variables.id] });
    },
  });
}

export function useDeleteSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteSchedule({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY] });
    },
  });
}

export function useBulkCreateSchedules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: CreateScheduleDto[]) => bulkCreateSchedules({ data: { data: dto } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY] });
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY] });
    },
  });
}

export function useClearOptimizedSchedules() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => clearOptimizedSchedules(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCHEDULES_KEY] });
    },
  });
}

export function useExportSchedules() {
  return useMutation({
    mutationFn: () => exportSchedules(),
  });
}
