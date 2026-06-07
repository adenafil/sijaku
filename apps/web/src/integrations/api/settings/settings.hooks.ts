import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks'
import { invalidateMany } from '../query-invalidation'
import {
  courseKeys,
  dashboardKeys,
  lecturerKeys,
  optimizationKeys,
  programStudiKeys,
  roomKeys,
  scheduleKeys,
} from '../query-keys'
import {
  activateAcademicVersion,
  createAcademicVersion,
  deleteAcademicVersion,
  getAcademicVersions,
  getGeneralSettings,
  getIntegrationSettings,
  regenerateIntegrationApiKey,
  updateAcademicVersion,
  updateOptimizationPreferences,
} from './settings.api'
import type {
  CreateAcademicVersionDto,
  UpdateAcademicVersionDto,
  UpdateOptimizationPreferencesDto,
} from './settings.types'

export const SETTINGS_KEY = 'settings'

export async function invalidateAcademicVersionScopedQueries(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  await invalidateMany(queryClient, [
    [SETTINGS_KEY],
    dashboardKeys.all,
    DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
    DASHBOARD_STATS_QUERY_KEY,
    dashboardKeys.roomUtilization(),
    dashboardKeys.weeklyDistribution(),
    dashboardKeys.latestOptimizationProgress(),
    courseKeys.all,
    lecturerKeys.all,
    roomKeys.all,
    programStudiKeys.all,
    scheduleKeys.all,
    optimizationKeys.all,
  ])
}

export function useGeneralSettings() {
  return useQuery({
    queryKey: [SETTINGS_KEY, 'general'],
    queryFn: () => getGeneralSettings(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useAcademicVersions() {
  return useQuery({
    queryKey: [SETTINGS_KEY, 'versions'],
    queryFn: () => getAcademicVersions(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useIntegrationSettings() {
  return useQuery({
    queryKey: [SETTINGS_KEY, 'integration'],
    queryFn: () => getIntegrationSettings(),
    staleTime: 1000 * 60,
  })
}

export function useCreateAcademicVersion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateAcademicVersionDto) =>
      createAcademicVersion({ data }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [[SETTINGS_KEY]])
    },
  })
}

export function useActivateAcademicVersion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => activateAcademicVersion({ data: { id } }),
    onSuccess: async () => {
      await invalidateAcademicVersionScopedQueries(queryClient)
    },
  })
}

export function useUpdateAcademicVersion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAcademicVersionDto }) =>
      updateAcademicVersion({ data: { id, payload: data } }),
    onSuccess: async () => {
      await invalidateAcademicVersionScopedQueries(queryClient)
    },
  })
}

export function useDeleteAcademicVersion() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteAcademicVersion({ data: { id } }),
    retry: false,
    onSuccess: async () => {
      await invalidateAcademicVersionScopedQueries(queryClient)
    },
  })
}

export function useUpdateOptimizationPreferences() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateOptimizationPreferencesDto) =>
      updateOptimizationPreferences({ data }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [[SETTINGS_KEY]])
    },
  })
}

export function useRegenerateIntegrationApiKey() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => regenerateIntegrationApiKey(),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SETTINGS_KEY, 'integration'],
        [SETTINGS_KEY, 'general'],
      ])
    },
  })
}
