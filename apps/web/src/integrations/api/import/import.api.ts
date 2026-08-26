import { createServerFn } from '@tanstack/react-start';
import { throwApiError } from '@/lib/auth-state';
import { apiClient } from '@/lib/api-client';
import { AxiosError } from 'axios';
import type { ImportResult } from './import.types';
import { getApiBaseUrl, getAuthHeaders } from '../server-api-client';
import {
  downloadTemplateInputSchema,
  validateWith,
} from '../server-function-schemas';

const BASE_URL = '/import';

function getImportErrorMessage(error: unknown, fallbackMessage: string) {
  if (error instanceof AxiosError) {
    const message =
      typeof error.response?.data === 'object' &&
      error.response?.data &&
      'message' in error.response.data
        ? error.response.data.message
        : undefined

    if (Array.isArray(message)) {
      return message.map(String).join('; ') || fallbackMessage
    }

    if (typeof message === 'string' && message.trim()) {
      return message
    }

    return error.response ? fallbackMessage : error.message || fallbackMessage
  }

  if (error instanceof Error) {
    return error.message
  }

  return fallbackMessage
}

async function uploadImportFile(
  endpoint: 'courses' | 'lecturers' | 'rooms',
  file: File,
  options?: { overwrite?: boolean },
): Promise<ImportResult> {
  const formData = new FormData()
  formData.append('file', file)

  if (options?.overwrite !== undefined) {
    formData.append('overwrite', String(options.overwrite))
  }

  try {
    const response = await apiClient.post<ImportResult>(`${BASE_URL}/${endpoint}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })

    return response.data
  } catch (error) {
    throw new Error(
      getImportErrorMessage(error, `Failed to import ${endpoint}`),
    )
  }
}

export function importCourses(
  file: File,
  options?: { overwrite?: boolean },
) {
  return uploadImportFile('courses', file, options)
}

export function importLecturers(
  file: File,
  options?: { overwrite?: boolean },
) {
  return uploadImportFile('lecturers', file, options)
}

export function importRooms(
  file: File,
  options?: { overwrite?: boolean },
) {
  return uploadImportFile('rooms', file, options)
}

export const downloadTemplate = createServerFn({ method: 'GET' })
  .validator(validateWith(downloadTemplateInputSchema))
  .handler(async ({ data }): Promise<{ data: string; contentType: string; filename: string }> => {
    const response = await fetch(`${getApiBaseUrl()}${BASE_URL}/template/${data.type}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to download template');
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const filename = response.headers.get('content-disposition')?.match(/filename="?([^"]+)"?/)?.[1] || `${data.type}-template.xlsx`;

    return { data: base64, contentType, filename };
  });
