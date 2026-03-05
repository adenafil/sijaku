import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getLecturers,
  getLecturerById,
  createLecturer,
  updateLecturer,
  deleteLecturer,
  addResearchDay,
  removeResearchDay,
  addPreferredTime,
  removePreferredTime,
  exportLecturers,
} from './lecturers.api';
import type { CreateLecturerDto, UpdateLecturerDto, AddResearchDayDto, AddPreferredTimeDto } from './lecturers.types';

const LECTURERS_KEY = 'lecturers';

export function useLecturers() {
  return useQuery({
    queryKey: [LECTURERS_KEY],
    queryFn: () => getLecturers(),
    staleTime: 1000 * 60 * 10,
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY] });
    },
  });
}

export function useUpdateLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLecturerDto }) =>
      updateLecturer({ data: { id, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY] });
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY, variables.id] });
    },
  });
}

export function useDeleteLecturer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteLecturer({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY] });
    },
  });
}

export function useAddResearchDay() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lecturerId, data }: { lecturerId: string; data: AddResearchDayDto }) =>
      addResearchDay({ data: { lecturerId, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY, variables.lecturerId] });
    },
  });
}

export function useRemoveResearchDay() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lecturerId, dayId }: { lecturerId: string; dayId: string }) =>
      removeResearchDay({ data: { lecturerId, dayId } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY, variables.lecturerId] });
    },
  });
}

export function useAddPreferredTime() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lecturerId, data }: { lecturerId: string; data: AddPreferredTimeDto }) =>
      addPreferredTime({ data: { lecturerId, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY, variables.lecturerId] });
    },
  });
}

export function useRemovePreferredTime() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ lecturerId, timeId }: { lecturerId: string; timeId: string }) =>
      removePreferredTime({ data: { lecturerId, timeId } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [LECTURERS_KEY, variables.lecturerId] });
    },
  });
}

export function useExportLecturers() {
  return useMutation({
    mutationFn: () => exportLecturers(),
  });
}
