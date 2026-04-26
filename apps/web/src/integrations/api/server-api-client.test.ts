import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiFetchJson } from './server-api-client'

vi.mock('@tanstack/react-start/server', () => ({
  getRequestHeaders: () => new Headers(),
  getResponseHeaders: () => new Headers(),
}))

describe('apiFetchJson', () => {
  afterEach(() => {
    vi.restoreAllMocks()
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
})
