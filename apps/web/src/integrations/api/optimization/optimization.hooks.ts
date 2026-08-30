import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import { optimizationKeys } from '../query-keys';
import {
  getOptimizations,
  getOptimizationById,
  runOptimization,
  cancelOptimization,
  retryOptimization,
  getOptimizationProgress,
  getQueueStatus,
  getActiveJobs,
  deleteOptimization,
  exportOptimization,
  getTimetableShares,
  createTimetableShare,
  deleteTimetableShare,
  revokeTimetableShare,
  updateTimetableSharePdf,
} from './optimization.api';
import { downloadOptimizationTimetablePdf } from './optimization-download';
import { OptimizationStatus } from './optimization.types';
import type {
  RunOptimizationDto,
  OptimizationProgress,
  OptimizationFilters,
} from './optimization.types';
import { INITIAL_ONLY_GLOBAL_PROGRESS_META } from '@/lib/global-progress';

const terminalStatuses: OptimizationStatus[] = [
  OptimizationStatus.COMPLETED,
  OptimizationStatus.FAILED,
  OptimizationStatus.CANCELLED,
];

export function useOptimizations(filters?: OptimizationFilters) {
  return useQuery({
    queryKey: optimizationKeys.list(filters),
    queryFn: () => getOptimizations({ data: { filters } }),
    staleTime: 0,
    // Only poll when there are active (non-terminal) optimizations
    refetchInterval: (query) => {
      const data = query.state.data?.data;
      if (!data || data.length === 0) return false;

      const hasActiveOptimizations = data.some(
        (opt) => !terminalStatuses.includes(opt.status),
      );

      return hasActiveOptimizations ? 5000 : false;
    },
    meta: INITIAL_ONLY_GLOBAL_PROGRESS_META,
  });
}

export function useOptimization(id: string) {
  return useQuery({
    queryKey: optimizationKeys.detail(id),
    queryFn: () => getOptimizationById({ data: { id } }),
    enabled: !!id,
    // Poll while optimization is in a non-terminal state so completion is
    // detected automatically without a manual page refresh.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || terminalStatuses.includes(status)) return false;
      return 2000;
    },
    meta: INITIAL_ONLY_GLOBAL_PROGRESS_META,
  });
}

export function useRunOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data?: RunOptimizationDto) =>
      runOptimization({ data: { data } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        optimizationKeys.list(),
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useCancelOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => cancelOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        optimizationKeys.all,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useRetryOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => retryOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        optimizationKeys.all,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useOptimizationProgress(id: string) {
  return useQuery<OptimizationProgress>({
    queryKey: optimizationKeys.progress(id),
    queryFn: () => getOptimizationProgress({ data: { id } }),
    enabled: !!id,
    // Poll every second, but stop when we have a terminal status
    refetchInterval: (query) => {
      const data = query.state.data as OptimizationProgress | undefined;
      if (!data) return 1000;
      // Check if this optimization has reached 100% progress or has terminal status indicators
      if (data.progress >= 1) return false;
      return 1000;
    },
    meta: INITIAL_ONLY_GLOBAL_PROGRESS_META,
  });
}

export function useQueueStatus() {
  return useQuery({
    queryKey: optimizationKeys.queue(),
    queryFn: () => getQueueStatus(),
    refetchInterval: 5000,
    meta: INITIAL_ONLY_GLOBAL_PROGRESS_META,
  });
}

export function useActiveJobs() {
  return useQuery({
    queryKey: optimizationKeys.activeJobs(),
    queryFn: () => getActiveJobs(),
    refetchInterval: 2000,
    meta: INITIAL_ONLY_GLOBAL_PROGRESS_META,
  });
}

export function useDeleteOptimization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        optimizationKeys.list(),
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useExportOptimization() {
  return useMutation({
    mutationFn: ({ id, format }: { id: string; format: 'csv' | 'json' }) =>
      exportOptimization({ data: { id, format } }),
  });
}

export function useExportOptimizationTimetablePdf() {
  return useMutation({
    mutationFn: ({
      id,
      variant,
      basis,
    }: {
      id: string;
      variant?: 'color' | 'plain';
      basis?: 'class' | 'lecturer' | 'summary';
    }) => downloadOptimizationTimetablePdf({ id, variant, basis }),
  });
}

export function useTimetableShares(id: string, enabled = true) {
  return useQuery({
    queryKey: optimizationKeys.shares(id),
    queryFn: () => getTimetableShares({ data: { id } }),
    enabled: enabled && !!id,
  });
}

export function useCreateTimetableShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      id: string;
      basis: 'class' | 'lecturer' | 'summary';
      variant: 'color' | 'plain';
    }) => createTimetableShare({ data }),
    onSuccess: async (_share, variables) => {
      await queryClient.invalidateQueries({
        queryKey: optimizationKeys.shares(variables.id),
      });
    },
  });
}

export function useRevokeTimetableShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { id: string; shareId: string }) =>
      revokeTimetableShare({ data }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({
        queryKey: optimizationKeys.shares(variables.id),
      });
    },
  });
}

export function useUpdateTimetableSharePdf() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { id: string; shareId: string }) =>
      updateTimetableSharePdf({ data }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({
        queryKey: optimizationKeys.shares(variables.id),
      });
    },
  });
}

export function useDeleteTimetableShare() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { id: string; shareId: string }) =>
      deleteTimetableShare({ data }),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({
        queryKey: optimizationKeys.shares(variables.id),
      });
    },
  });
}
