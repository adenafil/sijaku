import { describe, expect, it } from 'vitest'

import {
  AUTH_EXPIRED_MESSAGE,
  isAuthExpiredError,
  throwApiError,
} from './auth-state'

describe('auth-state helpers', () => {
  it('maps 401 responses to the auth-expired sentinel', async () => {
    const response = new Response(null, { status: 401 })

    await expect(throwApiError(response, 'fallback')).rejects.toMatchObject({
      message: AUTH_EXPIRED_MESSAGE,
    })
  })

  it('preserves backend error messages for non-401 responses', async () => {
    const response = new Response(JSON.stringify({ message: 'Detailed failure' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    await expect(throwApiError(response, 'fallback')).rejects.toMatchObject({
      message: 'Detailed failure',
    })
  })

  it('detects only auth-expired errors', () => {
    expect(isAuthExpiredError(new Error(AUTH_EXPIRED_MESSAGE))).toBe(true)
    expect(isAuthExpiredError(new Error('different'))).toBe(false)
    expect(isAuthExpiredError('AUTH_EXPIRED')).toBe(false)
  })
})
