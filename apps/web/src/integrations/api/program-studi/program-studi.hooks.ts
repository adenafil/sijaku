import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getProgramStudi,
  getProgramStudiById,
  getProgramStudiManagement,
  createProgramStudi,
  updateProgramStudi,
  deleteProgramStudi,
} from './program-studi.api';
import type {
  CreateProgramStudiDto,
  UpdateProgramStudiDto,
} from './program-studi.types';
import { programStudiKeys } from '../query-keys';

export function useProgramStudi() {
  return useQuery({
    queryKey: programStudiKeys.all,
    queryFn: () => getProgramStudi(),
    staleTime: 1000 * 60 * 10,
  });
}

export function useProgramStudiById(id: string) {
  return useQuery({
    queryKey: programStudiKeys.detail(id),
    queryFn: () => getProgramStudiById({ data: { id } }),
    enabled: !!id,
  });
}

export function useProgramStudiManagement() {
  return useQuery({
    queryKey: programStudiKeys.management(),
    queryFn: () => getProgramStudiManagement(),
    staleTime: 1000 * 60 * 5,
  });
}

export function useCreateProgramStudi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateProgramStudiDto) =>
      createProgramStudi({ data: { data } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programStudiKeys.all });
    },
  });
}

export function useUpdateProgramStudi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProgramStudiDto }) =>
      updateProgramStudi({ data: { id, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: programStudiKeys.all });
      queryClient.invalidateQueries({
        queryKey: programStudiKeys.detail(variables.id),
      });
    },
  });
}

export function useDeleteProgramStudi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteProgramStudi({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programStudiKeys.all });
    },
  });
}
