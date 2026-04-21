import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SETTINGS_KEY] })
      queryClient.invalidateQueries({ queryKey: [DASHBOARD_KEY] })
    },
  })
}
