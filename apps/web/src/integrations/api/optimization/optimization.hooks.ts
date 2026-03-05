import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getOptimizations,
  getOptimizationById,
  runOptimization,
  cancelOptimization,
  applyOptimization,
  retryOptimization,
  getOptimizationProgress,
  getQueueStatus,
  getActiveJobs,
  deleteOptimization,
  exportOptimization,
} from './optimization.api';
import type { RunOptimizationDto } from './optimization.types';

const OPTIMIZATION_KEY = 'optimization';

export function useOptimizations() {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'list'],
    queryFn: () => getOptimizations(),
    staleTime: 1000 * 60 * 2,
  });
}

export function useOptimization(id: string) {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, id],
    queryFn: () => getOptimizationById({ data: { id } }),
    enabled: !!id,
  });
}

export function useRunOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data?: RunOptimizationDto) => runOptimization({ data: { data } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY, 'list'] });
    },
  });
}

export function useCancelOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => cancelOptimization({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY] });
    },
  });
}

export function useApplyOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => applyOptimization({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY] });
      queryClient.invalidateQueries({ queryKey: ['schedules'] });
    },
  });
}

export function useRetryOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => retryOptimization({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY] });
    },
  });
}

export function useOptimizationProgress(id: string) {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'progress', id],
    queryFn: () => getOptimizationProgress({ data: { id } }),
    enabled: !!id,
    refetchInterval: 1000,
  });
}

export function useQueueStatus() {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'queue'],
    queryFn: () => getQueueStatus(),
    refetchInterval: 5000,
  });
}

export function useActiveJobs() {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'active-jobs'],
    queryFn: () => getActiveJobs(),
    refetchInterval: 2000,
  });
}

export function useDeleteOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteOptimization({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY, 'list'] });
    },
  });
}

export function useExportOptimization() {
  return useMutation({
    mutationFn: ({ id, format }: { id: string; format: 'csv' | 'json' }) =>
      exportOptimization({ data: { id, format } }),
  });
}
