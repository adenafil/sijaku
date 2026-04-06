import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import type {
  OptimizationResult,
  OptimizationProgress,
  QueueStatus,
  PaginatedOptimizationResponse,
  OptimizationFilters,
  RunOptimizationDto,
} from './optimization.types'

const API_URL = process.env.API_URL || 'http://localhost:3000'
const BASE_URL = '/optimization'

// Helper to get auth headers with cookies
function getAuthHeaders() {
  const headers = getRequestHeaders()
  return {
    'Content-Type': 'application/json',
    Cookie: headers.get('cookie') || '',
    Origin: 'http://localhost:3000',
  }
}

function arrayBufferToBase64(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer)
  const chunkSize = 0x8000
  let binary = ''

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize)
    binary += String.fromCharCode(...chunk)
  }

  return btoa(binary)
}

function parseAttachmentFilename(
  contentDisposition: string | null,
): string | null {
  if (!contentDisposition) return null

  const utf8Match = contentDisposition.match(/filename\\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {
      return utf8Match[1]
    }
  }

  const plainMatch = contentDisposition.match(/filename=\"?([^\";]+)\"?/i)
  if (plainMatch?.[1]) {
    return plainMatch[1]
  }

  return null
}

export const getOptimizations = createServerFn({ method: 'GET' })
  .inputValidator((data?: { filters?: OptimizationFilters }) => data)
  .handler(async ({ data }): Promise<PaginatedOptimizationResponse> => {
    const filters = data?.filters
    const queryParams = new URLSearchParams()

    if (filters?.page) queryParams.set('page', String(filters.page))
    if (filters?.pageSize) queryParams.set('pageSize', String(filters.pageSize))
    if (filters?.algorithmType)
      queryParams.set('algorithmType', filters.algorithmType)
    if (filters?.status) queryParams.set('status', filters.status)
    if (filters?.appliedToSchedule !== undefined)
      queryParams.set('appliedToSchedule', String(filters.appliedToSchedule))

    const queryString = queryParams.toString()
    const url = `${API_URL}${BASE_URL}${queryString ? `?${queryString}` : ''}`

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch optimizations' }))
      throw new Error(error.message || 'Failed to fetch optimizations')
    }

    return response.json()
  })

export const getOptimizationById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<OptimizationResult> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch optimization' }))
      throw new Error(error.message || 'Failed to fetch optimization')
    }

    return response.json()
  })

export const runOptimization = createServerFn({ method: 'POST' })
  .inputValidator((data?: { data?: RunOptimizationDto }) => data)
  .handler(async ({ data }): Promise<{ id: string }> => {
    const response = await fetch(`${API_URL}${BASE_URL}/run`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data?.data || {}),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to run optimization' }))
      throw new Error(error.message || 'Failed to run optimization')
    }

    const json = await response.json()
    // Backend returns { optimization: { id, ... }, job: { ... } }
    // Normalise to { id } so callers can do result.id
    const id = json?.optimization?.id ?? json?.id
    if (!id) throw new Error('No optimization ID returned from server')
    return { id }
  })

export const cancelOptimization = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to cancel optimization' }))
      throw new Error(error.message || 'Failed to cancel optimization')
    }
  })

export const applyOptimization = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}/apply`, {
      method: 'POST',
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to apply optimization' }))
      throw new Error(error.message || 'Failed to apply optimization')
    }
  })

export const retryOptimization = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}/retry`, {
      method: 'POST',
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to retry optimization' }))
      throw new Error(error.message || 'Failed to retry optimization')
    }
  })

export const getOptimizationProgress = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<OptimizationProgress> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}/progress`, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch progress' }))
      throw new Error(error.message || 'Failed to fetch progress')
    }

    return response.json()
  })

export const getQueueStatus = createServerFn({ method: 'GET' }).handler(
  async (): Promise<QueueStatus> => {
    const response = await fetch(`${API_URL}${BASE_URL}/queue-status`, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch queue status' }))
      throw new Error(error.message || 'Failed to fetch queue status')
    }

    return response.json()
  },
)

export const getActiveJobs = createServerFn({ method: 'GET' }).handler(
  async (): Promise<OptimizationResult[]> => {
    const response = await fetch(`${API_URL}${BASE_URL}/active-jobs`, {
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to fetch active jobs' }))
      throw new Error(error.message || 'Failed to fetch active jobs')
    }

    return response.json()
  },
)

export const deleteOptimization = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    })

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to delete optimization' }))
      throw new Error(error.message || 'Failed to delete optimization')
    }
  })

export const exportOptimization = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string; format: 'csv' | 'json' }) => data)
  .handler(async ({ data }): Promise<{ data: string; contentType: string }> => {
    const response = await fetch(
      `${API_URL}${BASE_URL}/${data.id}/export?format=${data.format}`,
      {
        headers: getAuthHeaders(),
      },
    )

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ message: 'Failed to export optimization' }))
      throw new Error(error.message || 'Failed to export optimization')
    }

    const arrayBuffer = await response.arrayBuffer()
    const base64 = arrayBufferToBase64(arrayBuffer)
    const contentType =
      response.headers.get('content-type') || 'application/octet-stream'

    return { data: base64, contentType }
  })

export const exportOptimizationTimetablePdf = createServerFn({ method: 'GET' })
  .inputValidator(
    (data: {
      id: string
      variant?: 'color' | 'plain'
      basis?: 'class' | 'lecturer'
    }) => data,
  )
  .handler(
    async ({
      data,
    }): Promise<{ data: string; contentType: string; filename: string }> => {
      const queryParams = new URLSearchParams()
      if (data.variant) {
        queryParams.set('variant', data.variant)
      }
      if (data.basis) {
        queryParams.set('basis', data.basis)
      }
      const queryString = queryParams.toString()

      const response = await fetch(
        `${API_URL}${BASE_URL}/${data.id}/timetable/pdf${queryString ? `?${queryString}` : ''}`,
        {
          headers: getAuthHeaders(),
        },
      )

      if (!response.ok) {
        const error = await response
          .json()
          .catch(() => ({ message: 'Failed to export timetable PDF' }))
        throw new Error(error.message || 'Failed to export timetable PDF')
      }

      const arrayBuffer = await response.arrayBuffer()
      const base64 = arrayBufferToBase64(arrayBuffer)
      const contentType =
        response.headers.get('content-type') || 'application/pdf'
      const filename =
        parseAttachmentFilename(response.headers.get('content-disposition')) ||
        `timetable-${data.id}.pdf`

      return { data: base64, contentType, filename }
    },
  )
