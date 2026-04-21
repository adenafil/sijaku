import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server'
import { throwApiError } from '@/lib/auth-state'
import type { GeneralSettings, UpdateGeneralSettingsDto } from './settings.types'

const API_URL = process.env.API_URL || 'http://localhost:3000'
const BASE_URL = '/settings'

function forwardCookies(response: Response) {
  const setCookieHeader = response.headers.get('set-cookie')
  if (setCookieHeader) {
    const resHeaders = getResponseHeaders()
    const cookies = setCookieHeader.split(',')
    cookies.forEach((cookie) => {
      resHeaders.append('set-cookie', cookie.trim())
    })
  }
}

function getAuthHeaders() {
  const headers = getRequestHeaders()
  return {
    'Content-Type': 'application/json',
    Cookie: headers.get('cookie') || '',
    Origin: 'http://localhost:3000',
  }
}

export const getGeneralSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<GeneralSettings> => {
    const response = await fetch(`${API_URL}${BASE_URL}/general`, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch general settings')
    }

    return response.json()
  },
)

export const updateGeneralSettings = createServerFn({ method: 'POST' })
  .inputValidator((data: UpdateGeneralSettingsDto) => data)
  .handler(async ({ data }): Promise<GeneralSettings> => {
    const response = await fetch(`${API_URL}${BASE_URL}/general`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    })

    forwardCookies(response)

    if (!response.ok) {
      await throwApiError(response, 'Failed to update general settings')
    }

    return response.json()
  })
