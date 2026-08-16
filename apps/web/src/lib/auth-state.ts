import type {
  SignInFailureCode,
  SignUpFailureCode,
} from '@/integrations/auth/auth.types'

export const AUTH_KEY = 'auth'
export const AUTH_SESSION_QUERY_KEY = [AUTH_KEY, 'session'] as const
export const AUTH_EXPIRED_MESSAGE = 'AUTH_EXPIRED'
export const AUTH_CHECK_FAILED_MESSAGE = 'AUTH_CHECK_FAILED'
export const AUTH_LOGOUT_REDIRECT_KEY = 'auth.logout.redirect'

export type AuthRedirectReason = 'expired'

export class SignInError extends Error {
  constructor(public readonly code: SignInFailureCode) {
    super(code)
    this.name = 'SignInError'
  }
}

export class SignUpError extends Error {
  constructor(public readonly code: SignUpFailureCode) {
    super(code)
    this.name = 'SignUpError'
  }
}

export function getSignInFailureCodeForStatus(
  status: number,
): SignInFailureCode | null {
  if (status === 401) {
    return 'INVALID_CREDENTIALS'
  }

  if (status === 429) {
    return 'RATE_LIMITED'
  }

  return null
}

export function getSignInErrorMessage(error: unknown): string {
  if (error instanceof SignInError) {
    if (error.code === 'INVALID_CREDENTIALS') {
      return 'Email atau kata sandi tidak sesuai.'
    }

    if (error.code === 'RATE_LIMITED') {
      return 'Terlalu banyak percobaan login. Silakan coba lagi beberapa saat.'
    }
  }

  return 'Login belum dapat diproses. Silakan coba kembali.'
}

export function getSignUpErrorMessage(error: unknown): string {
  if (error instanceof SignUpError) {
    switch (error.code) {
      case 'REGISTRATION_DISABLED':
        return 'Registrasi publik telah ditutup oleh administrator.'
      case 'EMAIL_ALREADY_USED':
        return 'Email tersebut sudah terdaftar. Silakan masuk dengan akun yang ada.'
      case 'RATE_LIMITED':
        return 'Terlalu banyak percobaan registrasi. Silakan coba lagi beberapa saat.'
      case 'VALIDATION_FAILED':
        return 'Data registrasi belum memenuhi persyaratan.'
      case 'UNAVAILABLE':
        break
    }
  }

  return 'Registrasi belum dapat diproses. Silakan coba kembali.'
}

export function createAuthExpiredError() {
  return new Error(AUTH_EXPIRED_MESSAGE)
}

export function createAuthCheckFailedError() {
  return new Error(AUTH_CHECK_FAILED_MESSAGE)
}

export function isAuthExpiredError(error: unknown): error is Error {
  return error instanceof Error && error.message === AUTH_EXPIRED_MESSAGE
}

export function isAuthCheckFailedError(error: unknown): error is Error {
  return error instanceof Error && error.message === AUTH_CHECK_FAILED_MESSAGE
}

export function markLogoutRedirectIntent() {
  if (typeof window === 'undefined') {
    return
  }

  window.sessionStorage.setItem(AUTH_LOGOUT_REDIRECT_KEY, '1')
}

export function clearLogoutRedirectIntent() {
  if (typeof window === 'undefined') {
    return
  }

  window.sessionStorage.removeItem(AUTH_LOGOUT_REDIRECT_KEY)
}

export function hasLogoutRedirectIntent() {
  if (typeof window === 'undefined') {
    return false
  }

  return window.sessionStorage.getItem(AUTH_LOGOUT_REDIRECT_KEY) === '1'
}

function getApiErrorMessage(
  payload: unknown,
  fallbackMessage: string,
): string {
  if (!payload || typeof payload !== 'object') {
    return fallbackMessage
  }

  const { message } = payload as { message?: unknown }

  if (typeof message === 'string' && message.trim()) {
    return message
  }

  if (Array.isArray(message)) {
    const messages = message
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean)

    if (messages.length > 0) {
      return messages.join('; ')
    }
  }

  return fallbackMessage
}

export async function throwApiError(
  response: Response,
  fallbackMessage: string,
): Promise<never> {
  if (response.status === 401) {
    throw createAuthExpiredError()
  }

  let message = fallbackMessage

  try {
    const payload = await response.json()
    message = getApiErrorMessage(payload, fallbackMessage)
  } catch {
    // Fall back to the provided message when the response body is empty or invalid.
  }

  throw new Error(message)
}
