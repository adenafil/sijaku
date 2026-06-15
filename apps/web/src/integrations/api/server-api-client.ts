import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server'
import { throwApiError as throwAuthApiError } from '@/lib/auth-state'

const LOCAL_DEV_API_URL = 'http://localhost:3000'
const LOCAL_DEV_WEB_URL = 'http://localhost:5173'

export interface ApiFetchOptions extends RequestInit {
  errorMessage: string
  forwardCookies?: boolean
}

export interface ApiBinaryPayload {
  data: string
  contentType: string
}

/**
 * Returns the backend API origin used by TanStack Start server functions.
 * Keep this centralized so web server functions do not drift on localhost,
 * deployed API origins, or auth-related headers.
 */
export function getApiBaseUrl(): string {
  return process.env.API_INTERNAL_URL || process.env.API_URL || process.env.VITE_API_URL || LOCAL_DEV_API_URL
}

export function getWebOrigin(): string {
  return process.env.WEB_PUBLIC_URL || LOCAL_DEV_WEB_URL
}

/**
 * Builds backend request headers from the incoming TanStack Start request.
 * This preserves the browser cookie when a server function proxies to the API.
 */
export function getAuthHeaders(
  headers?: HeadersInit,
): HeadersInit {
  const requestHeaders = getRequestHeaders()

  const forwardedHeaders = [
    'cf-connecting-ip',
    'x-forwarded-for',
    'x-real-ip',
    'x-forwarded-proto',
    'x-forwarded-host',
  ].reduce<Record<string, string>>((acc, headerName) => {
    const value = requestHeaders.get(headerName)
    if (value) {
      acc[headerName] = value
    }
    return acc
  }, {})

  return {
    'Content-Type': 'application/json',
    Cookie: requestHeaders.get('cookie') || '',
    Origin: getWebOrigin(),
    ...forwardedHeaders,
    ...headers,
  }
}

/**
 * Converts optional filter objects into backend query strings.
 * Empty strings, nulls, and undefined values are skipped so list endpoints do
 * not receive accidental blank filters.
 */
export function buildQueryString(params?: object): string {
  if (!params) return ''

  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value))
    }
  }

  const queryString = searchParams.toString()
  return queryString ? `?${queryString}` : ''
}

/**
 * Mirrors backend Set-Cookie headers onto the TanStack Start response.
 * This intentionally preserves the existing comma-split behavior used by the
 * app while keeping it in one place for future runtime-specific hardening.
 */
export function forwardSetCookieHeaders(response: Response): void {
  const setCookieHeader = response.headers.get('set-cookie')
  if (!setCookieHeader) return

  const responseHeaders = getResponseHeaders()
  for (const cookie of setCookieHeader.split(',')) {
    responseHeaders.append('set-cookie', cookie.trim())
  }
}

export async function throwApiError(
  response: Response,
  fallbackMessage: string,
): Promise<never> {
  await throwAuthApiError(response, fallbackMessage)
  throw new Error(fallbackMessage)
}

/**
 * Fetches JSON from the backend API and applies consistent auth headers,
 * cookie forwarding, and error mapping for server function proxy calls.
 */
export async function apiFetchJson<T>(
  path: string,
  { errorMessage, forwardCookies = false, headers, ...init }: ApiFetchOptions,
): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: getAuthHeaders(headers),
  })

  if (forwardCookies) {
    forwardSetCookieHeaders(response)
  }

  if (!response.ok) {
    await throwApiError(response, errorMessage)
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T
  }

  const text = await response.text()
  if (!text) {
    return undefined as T
  }

  return JSON.parse(text) as T
}

export async function apiFetchText(
  path: string,
  { errorMessage, forwardCookies = false, headers, ...init }: ApiFetchOptions,
): Promise<string> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: getAuthHeaders(headers),
  })

  if (forwardCookies) {
    forwardSetCookieHeaders(response)
  }

  if (!response.ok) {
    await throwApiError(response, errorMessage)
  }

  return response.text()
}

/** Encodes binary API responses in base64 so server functions can return them safely. */
export function arrayBufferToBase64(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer)
  const chunkSize = 0x8000
  let binary = ''

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize)
    binary += String.fromCharCode(...chunk)
  }

  return btoa(binary)
}

/**
 * Fetches binary content from the backend and returns a serializable base64
 * payload with the response content type preserved for browser downloads.
 */
export async function apiFetchBlobAsBase64(
  path: string,
  { errorMessage, forwardCookies = false, headers, ...init }: ApiFetchOptions,
): Promise<ApiBinaryPayload> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: getAuthHeaders(headers),
  })

  if (forwardCookies) {
    forwardSetCookieHeaders(response)
  }

  if (!response.ok) {
    await throwApiError(response, errorMessage)
  }

  const arrayBuffer = await response.arrayBuffer()
  const contentType =
    response.headers.get('content-type') || 'application/octet-stream'

  return {
    data: arrayBufferToBase64(arrayBuffer),
    contentType,
  }
}

export function parseAttachmentFilename(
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

  const plainMatch = contentDisposition.match(/filename="?([^";]+)"?/i)
  return plainMatch?.[1] ?? null
}
