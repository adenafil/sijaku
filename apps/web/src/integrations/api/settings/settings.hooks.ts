import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks'
import { invalidateMany } from '../query-invalidation'
import { getGeneralSettings, updateGeneralSettings } from './settings.api'
import type { UpdateGeneralSettingsDto } from './settings.types'

export const SETTINGS_KEY = 'settings'
const DASHBOARD_KEY = 'dashboard'

export function useGeneralSettings() {
  return useQuery({
    queryKey: [SETTINGS_KEY, 'general'],
    queryFn: () => getGeneralSettings(),
    staleTime: 1000 * 60 * 5,
  })
}

export function useUpdateGeneralSettings() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateGeneralSettingsDto) =>
      updateGeneralSettings({ data }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [SETTINGS_KEY],
        [DASHBOARD_KEY],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ])
    },
  })
}
