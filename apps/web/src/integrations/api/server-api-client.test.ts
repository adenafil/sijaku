import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
} from './server-api-client'

const headerMocks = vi.hoisted(() => ({
  requestHeaders: new Headers(),
  responseHeaders: new Headers(),
}))
vi.mock('@tanstack/react-start/server', () => ({
  getRequestHeaders: () => headerMocks.requestHeaders,
  getResponseHeaders: () => headerMocks.responseHeaders,
}))

describe('buildQueryString', () => {
  it('skips empty values and preserves false and zero filters', () => {
    expect(
      buildQueryString({
        page: 0,
        search: '',
        isActive: false,
        type: null,
        limit: undefined,
      }),
    ).toBe('?page=0&isActive=false')
  })

  it('returns an empty string when no usable params exist', () => {
    expect(buildQueryString()).toBe('')
    expect(buildQueryString({ search: '', page: undefined })).toBe('')
  })
})

describe('apiFetchJson', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    headerMocks.requestHeaders = new Headers()
    headerMocks.responseHeaders = new Headers()
  })

  it('resolves undefined for 204 No Content', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(null, { status: 204 }),
    )

    await expect(
      apiFetchJson<void>('/courses/course-id', {
        errorMessage: 'Failed to delete course',
        method: 'DELETE',
      }),
    ).resolves.toBeUndefined()
  })

  it('resolves undefined for 200 with empty body', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('', { status: 200 }),
    )

    await expect(
      apiFetchJson<void>('/empty', {
        errorMessage: 'Failed to fetch empty response',
      }),
    ).resolves.toBeUndefined()
  })

  it('parses JSON body for normal 200 response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    )

    await expect(
      apiFetchJson<{ ok: boolean }>('/ok', {
        errorMessage: 'Failed to fetch JSON',
      }),
    ).resolves.toEqual({ ok: true })
  })

  it('forwards request cookies and mirrors backend cookies when requested', async () => {
    headerMocks.requestHeaders = new Headers({ cookie: 'sid=abc' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'set-cookie': 'sid=next; Path=/' },
      }),
    )

    await apiFetchJson<{ ok: boolean }>('/ok', {
      errorMessage: 'Failed to fetch JSON',
      forwardCookies: true,
    })

    const [, init] = fetchMock.mock.calls[0] ?? []
    expect(new Headers(init?.headers).get('cookie')).toBe('sid=abc')
    expect(headerMocks.responseHeaders.get('set-cookie')).toBe('sid=next; Path=/')
  })

  it('keeps backend error messages for non-ok responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: 'Course with ID x not found' }), {
        status: 404,
      }),
    )

    await expect(
      apiFetchJson<void>('/courses/x', {
        errorMessage: 'Failed to delete course',
        method: 'DELETE',
      }),
    ).rejects.toThrow('Course with ID x not found')
  })

  it('joins backend validation messages for non-ok responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: [
            'optimizationAdvancedOverrides.logInterval must not be less than 1',
            'optimizationAdvancedOverrides.populationSize must not be less than 1',
          ],
        }),
        {
          status: 400,
        },
      ),
    )

    await expect(
      apiFetchJson<void>('/settings/optimization-preferences', {
        errorMessage: 'Failed to save optimization settings',
        method: 'PATCH',
      }),
    ).rejects.toThrow(
      'optimizationAdvancedOverrides.logInterval must not be less than 1; optimizationAdvancedOverrides.populationSize must not be less than 1',
    )
  })

  it('falls back to the provided message when the backend error body is unusable', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ message: [] }), {
        status: 500,
      }),
    )

    await expect(
      apiFetchJson<void>('/settings/optimization-preferences', {
        errorMessage: 'Failed to save optimization settings',
        method: 'PATCH',
      }),
    ).rejects.toThrow('Failed to save optimization settings')
  })
})

describe('apiFetchBlobAsBase64', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns base64 data with the backend content type', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new Uint8Array([72, 105]), {
        status: 200,
        headers: { 'content-type': 'text/plain' },
      }),
    )

    await expect(
      apiFetchBlobAsBase64('/download', {
        errorMessage: 'Failed to download',
      }),
    ).resolves.toEqual({ data: 'SGk=', contentType: 'text/plain' })
  })
})
