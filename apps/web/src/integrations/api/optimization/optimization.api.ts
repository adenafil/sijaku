import { createServerFn } from '@tanstack/react-start'
import {
  arrayBufferToBase64,
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
  getApiBaseUrl,
  getAuthHeaders,
  parseAttachmentFilename,
  throwApiError,
} from '../server-api-client'
import {
  exportOptimizationInputSchema,
  exportOptimizationTimetablePdfInputSchema,
  createTimetableShareInputSchema,
  deleteTimetableShareInputSchema,
  revokeTimetableShareInputSchema,
  updateTimetableSharePdfInputSchema,
  idInputSchema,
  optimizationFiltersInputSchema,
  runOptimizationInputSchema,
  validateWith,
} from '../server-function-schemas'
import type {
  OptimizationResult,
  OptimizationProgress,
  QueueStatus,
  PaginatedOptimizationResponse,
  OptimizationFilters,
  RunOptimizationDto,
  CreatedTimetableShare,
  TimetableShare,
} from './optimization.types'

const BASE_URL = '/optimization'

export const getOptimizations = createServerFn({ method: 'GET' })
  .validator(
    validateWith<{ filters?: OptimizationFilters } | undefined>(
      optimizationFiltersInputSchema,
    ),
  )
  .handler(async ({ data }): Promise<PaginatedOptimizationResponse> => {
    const filters = data?.filters
    return apiFetchJson<PaginatedOptimizationResponse>(
      `${BASE_URL}${buildQueryString(filters)}`,
      { errorMessage: 'Failed to fetch optimizations' },
    )
  })

export const getOptimizationById = createServerFn({ method: 'GET' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<OptimizationResult> => {
    return apiFetchJson<OptimizationResult>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch optimization',
    })
  })

/**
 * Starts an optimization job through the backend API and normalizes the legacy
 * backend response to the `{ id }` shape used by existing callers.
 */
export const runOptimization = createServerFn({ method: 'POST' })
  .validator(
    validateWith<{ data?: RunOptimizationDto } | undefined>(
      runOptimizationInputSchema,
    ),
  )
  .handler(async ({ data }): Promise<{ id: string }> => {
    const json = await apiFetchJson<{
      optimization?: { id?: string }
      id?: string
    }>(`${BASE_URL}/run`, {
      errorMessage: 'Failed to run optimization',
      method: 'POST',
      body: JSON.stringify(data?.data || {}),
    })

    const id = json?.optimization?.id ?? json?.id
    if (!id) throw new Error('No optimization ID returned from server')
    return { id }
  })

export const cancelOptimization = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}/cancel`, {
      errorMessage: 'Failed to cancel optimization',
      method: 'POST',
    })
  })

export const retryOptimization = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}/retry`, {
      errorMessage: 'Failed to retry optimization',
      method: 'POST',
    })
  })

export const getOptimizationProgress = createServerFn({ method: 'GET' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<OptimizationProgress> => {
    return apiFetchJson<OptimizationProgress>(
      `${BASE_URL}/${data.id}/progress`,
      {
        errorMessage: 'Failed to fetch progress',
      },
    )
  })

export const getQueueStatus = createServerFn({ method: 'GET' }).handler(
  async (): Promise<QueueStatus> => {
    return apiFetchJson<QueueStatus>(`${BASE_URL}/queue-status`, {
      errorMessage: 'Failed to fetch queue status',
    })
  },
)

export const getActiveJobs = createServerFn({ method: 'GET' }).handler(
  async (): Promise<OptimizationResult[]> => {
    return apiFetchJson<OptimizationResult[]>(`${BASE_URL}/active-jobs`, {
      errorMessage: 'Failed to fetch active jobs',
    })
  },
)

/** Deletes an optimization result without changing any queue protocol. */
export const deleteOptimization = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete optimization',
      method: 'DELETE',
    })
  })

export const exportOptimization = createServerFn({ method: 'GET' })
  .validator(validateWith(exportOptimizationInputSchema))
  .handler(async ({ data }): Promise<{ data: string; contentType: string }> => {
    return apiFetchBlobAsBase64(
      `${BASE_URL}/${data.id}/export${buildQueryString({ format: data.format })}`,
      { errorMessage: 'Failed to export optimization' },
    )
  })

export const exportOptimizationTimetablePdf = createServerFn({ method: 'GET' })
  .validator(validateWith(exportOptimizationTimetablePdfInputSchema))
  .handler(
    async ({
      data,
    }): Promise<{ data: string; contentType: string; filename: string }> => {
      const response = await fetch(
        `${getApiBaseUrl()}${BASE_URL}/${data.id}/timetable/pdf${buildQueryString(
          {
            variant: data.variant,
            basis: data.basis,
          },
        )}`,
        {
          headers: getAuthHeaders(),
        },
      )

      if (!response.ok) {
        await throwApiError(response, 'Failed to export timetable PDF')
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

export const getTimetableShares = createServerFn({ method: 'GET' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<TimetableShare[]> => {
    return apiFetchJson<TimetableShare[]>(
      `${BASE_URL}/${data.id}/timetable/shares`,
      {
        errorMessage: 'Failed to load public timetable links',
      },
    )
  })

export const createTimetableShare = createServerFn({ method: 'POST' })
  .validator(validateWith(createTimetableShareInputSchema))
  .handler(async ({ data }): Promise<CreatedTimetableShare> => {
    return apiFetchJson<CreatedTimetableShare>(
      `${BASE_URL}/${data.id}/timetable/shares`,
      {
        errorMessage: 'Failed to create public timetable link',
        method: 'POST',
        body: JSON.stringify({ basis: data.basis, variant: data.variant }),
      },
    )
  })

export const revokeTimetableShare = createServerFn({ method: 'POST' })
  .validator(validateWith(revokeTimetableShareInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(
      `${BASE_URL}/${data.id}/timetable/shares/${data.shareId}/revoke`,
      {
        errorMessage: 'Failed to revoke public timetable link',
        method: 'POST',
      },
    )
  })

export const updateTimetableSharePdf = createServerFn({ method: 'POST' })
  .validator(validateWith(updateTimetableSharePdfInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(
      `${BASE_URL}/${data.id}/timetable/shares/${data.shareId}/pdf`,
      {
        errorMessage: 'Failed to update public timetable PDF',
        method: 'PUT',
      },
    )
  })

export const deleteTimetableShare = createServerFn({ method: 'POST' })
  .validator(validateWith(deleteTimetableShareInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(
      `${BASE_URL}/${data.id}/timetable/shares/${data.shareId}`,
      {
        errorMessage: 'Failed to permanently delete public timetable link',
        method: 'DELETE',
      },
    )
  })
