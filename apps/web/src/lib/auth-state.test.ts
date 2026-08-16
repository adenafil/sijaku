import { describe, expect, it } from 'vitest'

import {
  AUTH_EXPIRED_MESSAGE,
  SignInError,
  SignUpError,
  getSignInErrorMessage,
  getSignUpErrorMessage,
  getSignInFailureCodeForStatus,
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

  it('joins backend validation messages when the payload message is an array', async () => {
    const response = new Response(
      JSON.stringify({
        message: [
          'optimizationAdvancedOverrides.logInterval must not be less than 1',
          'optimizationAdvancedOverrides.populationSize must not be less than 1',
        ],
      }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    )

    await expect(throwApiError(response, 'fallback')).rejects.toMatchObject({
      message:
        'optimizationAdvancedOverrides.logInterval must not be less than 1; optimizationAdvancedOverrides.populationSize must not be less than 1',
    })
  })

  it('falls back when the backend message is missing or unusable', async () => {
    const response = new Response(JSON.stringify({ message: [null, '   '] }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    })

    await expect(throwApiError(response, 'fallback')).rejects.toMatchObject({
      message: 'fallback',
    })
  })

  it('detects only auth-expired errors', () => {
    expect(isAuthExpiredError(new Error(AUTH_EXPIRED_MESSAGE))).toBe(true)
    expect(isAuthExpiredError(new Error('different'))).toBe(false)
    expect(isAuthExpiredError('AUTH_EXPIRED')).toBe(false)
  })

  it('maps sign-in failure codes to safe user-facing messages', () => {
    expect(
      getSignInErrorMessage(new SignInError('INVALID_CREDENTIALS')),
    ).toBe('Email atau kata sandi tidak sesuai.')
    expect(getSignInErrorMessage(new SignInError('RATE_LIMITED'))).toBe(
      'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat.',
    )
    expect(getSignInErrorMessage(new SignInError('UNAVAILABLE'))).toBe(
      'Login belum dapat diproses. Silakan coba kembali.',
    )
  })

  it('maps sign-up failure codes to safe user-facing messages', () => {
    expect(
      getSignUpErrorMessage(new SignUpError('REGISTRATION_DISABLED')),
    ).toBe('Registrasi publik telah ditutup oleh administrator.')
    expect(getSignUpErrorMessage(new SignUpError('EMAIL_ALREADY_USED'))).toBe(
      'Email tersebut sudah terdaftar. Silakan masuk dengan akun yang ada.',
    )
    expect(getSignUpErrorMessage(new SignUpError('RATE_LIMITED'))).toBe(
      'Terlalu banyak percobaan registrasi. Silakan coba lagi beberapa saat.',
    )
    expect(getSignUpErrorMessage(new Error('serialized backend error'))).toBe(
      'Registrasi belum dapat diproses. Silakan coba kembali.',
    )
  })

  it('classifies login response statuses without treating them as expired sessions', () => {
    expect(getSignInFailureCodeForStatus(401)).toBe('INVALID_CREDENTIALS')
    expect(getSignInFailureCodeForStatus(429)).toBe('RATE_LIMITED')
    expect(getSignInFailureCodeForStatus(500)).toBeNull()
  })

  it('does not expose unknown or serialized server-function errors', () => {
    const serializedError = new Error(
      '{"t":25,"c":"$TSR/Error","message":"AUTH_EXPIRED"}',
    )

    expect(getSignInErrorMessage(serializedError)).toBe(
      'Login belum dapat diproses. Silakan coba kembali.',
    )
    expect(getSignInErrorMessage('AUTH_EXPIRED')).toBe(
      'Login belum dapat diproses. Silakan coba kembali.',
    )
    expect(
      getSignInErrorMessage({
        t: 10,
        p: { c: '$TSR/Error', message: 'AUTH_EXPIRED' },
      }),
    ).toBe('Login belum dapat diproses. Silakan coba kembali.')
  })
})
