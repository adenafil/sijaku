import { createServerFn } from '@tanstack/react-start'
import { apiFetchJson } from '../server-api-client'
import type { GeneralSettings, UpdateGeneralSettingsDto } from './settings.types'

const BASE_URL = '/settings'

export const getGeneralSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<GeneralSettings> => {
    return apiFetchJson<GeneralSettings>(`${BASE_URL}/general`, {
      errorMessage: 'Failed to fetch general settings',
    })
  },
)

export const updateGeneralSettings = createServerFn({ method: 'POST' })
  .inputValidator((data: UpdateGeneralSettingsDto) => data)
  .handler(async ({ data }): Promise<GeneralSettings> => {
    return apiFetchJson<GeneralSettings>(`${BASE_URL}/general`, {
      errorMessage: 'Failed to update general settings',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data),
    })
  })
