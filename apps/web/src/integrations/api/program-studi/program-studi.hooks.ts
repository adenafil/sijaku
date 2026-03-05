import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getProgramStudi,
  getProgramStudiById,
  createProgramStudi,
  updateProgramStudi,
  deleteProgramStudi,
} from './program-studi.api';
import type { CreateProgramStudiDto, UpdateProgramStudiDto } from './program-studi.types';

const PROGRAM_STUDI_KEY = 'program-studi';

export function useProgramStudi() {
  return useQuery({
    queryKey: [PROGRAM_STUDI_KEY],
    queryFn: () => getProgramStudi(),
    staleTime: 1000 * 60 * 10,
  });
}

export function useProgramStudiById(id: string) {
  return useQuery({
    queryKey: [PROGRAM_STUDI_KEY, id],
    queryFn: () => getProgramStudiById({ data: { id } }),
    enabled: !!id,
  });
}

export function useCreateProgramStudi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateProgramStudiDto) => createProgramStudi({ data: { data } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROGRAM_STUDI_KEY] });
    },
  });
}

export function useUpdateProgramStudi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProgramStudiDto }) =>
      updateProgramStudi({ data: { id, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [PROGRAM_STUDI_KEY] });
      queryClient.invalidateQueries({ queryKey: [PROGRAM_STUDI_KEY, variables.id] });
    },
  });
}

export function useDeleteProgramStudi() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteProgramStudi({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROGRAM_STUDI_KEY] });
    },
  });
}
