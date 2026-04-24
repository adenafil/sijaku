import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_ROOM_UTILIZATION_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
  DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY,
} from '../dashboard/dashboard.hooks'
import { invalidateMany } from '../query-invalidation'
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
  exportOptimizationTimetablePdf,
} from './optimization.api'
import { OptimizationStatus } from './optimization.types'
import type {
  RunOptimizationDto,
  OptimizationProgress,
  OptimizationFilters,
} from './optimization.types'

const OPTIMIZATION_KEY = 'optimization'

const terminalStatuses: OptimizationStatus[] = [
  OptimizationStatus.COMPLETED,
  OptimizationStatus.FAILED,
  OptimizationStatus.CANCELLED,
]

export function useOptimizations(filters?: OptimizationFilters) {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'list', filters],
    queryFn: () => getOptimizations({ data: { filters } }),
    staleTime: 0,
    // Only poll when there are active (non-terminal) optimizations
    refetchInterval: (query) => {
      const data = query.state.data?.data
      if (!data || data.length === 0) return false

      const hasActiveOptimizations = data.some(
        (opt) => !terminalStatuses.includes(opt.status),
      )

      return hasActiveOptimizations ? 5000 : false
    },
  })
}

export function useOptimization(id: string) {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, id],
    queryFn: () => getOptimizationById({ data: { id } }),
    enabled: !!id,
    // Poll while optimization is in a non-terminal state so completion is
    // detected automatically without a manual page refresh.
    refetchInterval: (query) => {
      const status = (query.state.data as any)?.status
      const terminalStatuses = ['COMPLETED', 'FAILED', 'CANCELLED']
      if (!status || terminalStatuses.includes(status)) return false
      return 2000
    },
  })
}

export function useRunOptimization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data?: RunOptimizationDto) =>
      runOptimization({ data: { data } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [OPTIMIZATION_KEY, 'list'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ])
    },
  })
}

export function useCancelOptimization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => cancelOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [OPTIMIZATION_KEY],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ])
    },
  })
}

export function useApplyOptimization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => applyOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [OPTIMIZATION_KEY],
        ['schedules'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
        DASHBOARD_WEEKLY_DISTRIBUTION_QUERY_KEY,
        DASHBOARD_ROOM_UTILIZATION_QUERY_KEY,
      ])
    },
  })
}

export function useRetryOptimization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => retryOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [OPTIMIZATION_KEY],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ])
    },
  })
}

export function useOptimizationProgress(id: string) {
  return useQuery<OptimizationProgress>({
    queryKey: [OPTIMIZATION_KEY, 'progress', id],
    queryFn: () => getOptimizationProgress({ data: { id } }),
    enabled: !!id,
    // Poll every second, but stop when we have a terminal status
    refetchInterval: (query) => {
      const data = query.state.data as OptimizationProgress | undefined
      if (!data) return 1000
      // Check if this optimization has reached 100% progress or has terminal status indicators
      if (data.progress >= 1) return false
      return 1000
    },
  })
}

export function useQueueStatus() {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'queue'],
    queryFn: () => getQueueStatus(),
    refetchInterval: 5000,
  })
}

export function useActiveJobs() {
  return useQuery({
    queryKey: [OPTIMIZATION_KEY, 'active-jobs'],
    queryFn: () => getActiveJobs(),
    refetchInterval: 2000,
  })
}

export function useDeleteOptimization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteOptimization({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [OPTIMIZATION_KEY, 'list'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ])
    },
  })
}

export function useExportOptimization() {
  return useMutation({
    mutationFn: ({ id, format }: { id: string; format: 'csv' | 'json' }) =>
      exportOptimization({ data: { id, format } }),
  })
}

export function useExportOptimizationTimetablePdf() {
  return useMutation({
    mutationFn: ({
      id,
      variant,
      basis,
    }: {
      id: string
      variant?: 'color' | 'plain'
      basis?: 'class' | 'lecturer'
    }) => exportOptimizationTimetablePdf({ data: { id, variant, basis } }),
  })
}
