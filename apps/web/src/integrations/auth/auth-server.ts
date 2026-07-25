import { createServerFn } from '@tanstack/react-start';
import {
  AUTH_CHECK_FAILED_MESSAGE,
  createAuthCheckFailedError,
  getSignInFailureCodeForStatus,
  throwApiError,
} from '@/lib/auth-state';
import { logger } from '@/lib/logger';
import {
  apiFetchJson,
  forwardSetCookieHeaders,
  getApiBaseUrl,
  getAuthHeaders,
} from '../api/server-api-client';
import {
  changePasswordSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updateUserSchema,
  validateWith,
} from '../api/server-function-schemas';
import type { AuthSession, SignInResult } from './auth.types';

interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const serverSignUp = createServerFn({ method: 'POST' })
  .validator(validateWith(signUpSchema))
  .handler(async ({ data }): Promise<AuthSession> => {
    return apiFetchJson<AuthSession>('/api/auth/sign-up/email', {
      method: 'POST',
      body: JSON.stringify(data),
      errorMessage: 'Sign up failed',
      forwardCookies: true,
    });
  });

export const serverSignIn = createServerFn({ method: 'POST' })
  .validator(validateWith(signInSchema))
  .handler(async ({ data }): Promise<SignInResult> => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/sign-in/email`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
      });

      forwardSetCookieHeaders(response);

      const failureCode = getSignInFailureCodeForStatus(response.status);
      if (failureCode) {
        return { success: false, code: failureCode };
      }

      if (!response.ok) {
        logger.error('[Auth] Sign-in failed with non-OK response', {
          status: response.status,
          statusText: response.statusText,
        });
        return { success: false, code: 'UNAVAILABLE' };
      }

      const text = await response.text();
      if (!text.trim()) {
        logger.error('[Auth] Sign-in succeeded with an empty response');
        return { success: false, code: 'UNAVAILABLE' };
      }

      try {
        return {
          success: true,
          session: JSON.parse(text) as AuthSession,
        };
      } catch (error) {
        logger.error('[Auth] Sign-in returned invalid JSON', error);
        return { success: false, code: 'UNAVAILABLE' };
      }
    } catch (error) {
      logger.error('[Auth] Sign-in request failed', error);
      return { success: false, code: 'UNAVAILABLE' };
    }
  });

export const serverSignOut = createServerFn({ method: 'POST' })
  .handler(async (): Promise<{ success: boolean }> => {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/sign-out`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });

    forwardSetCookieHeaders(response)

    if (!response.ok && response.status !== 401) {
      throw new Error('Sign out failed');
    }

    return { success: true };
  });

export const serverGetSession = createServerFn({ method: 'GET' })
  .handler(async (): Promise<AuthSession | null> => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/get-session`, {
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        return null;
      }

      if (!response.ok) {
        logger.error('[Auth] Session check failed with non-OK response', {
          status: response.status,
          statusText: response.statusText,
        });
        throw createAuthCheckFailedError();
      }

      // Check if response body is empty before parsing
      const contentLength = response.headers.get('content-length');
      if (contentLength === '0' || response.body === null) {
        return null;
      }

      // Safely parse JSON response
      const text = await response.text();
      if (!text || text.trim() === '') {
        return null;
      }

      try {
        return JSON.parse(text) as AuthSession;
      } catch (error) {
        logger.error('[Auth] Session check returned invalid JSON', error);
        throw createAuthCheckFailedError();
      }
    } catch (error) {
      if (error instanceof Error && error.message === AUTH_CHECK_FAILED_MESSAGE) {
        throw error;
      }

      logger.error('[Auth] Session check request failed', error);
      throw createAuthCheckFailedError();
    }
  });

export const serverUpdateUser = createServerFn({ method: 'POST' })
  .validator(validateWith(updateUserSchema))
  .handler(async ({ data }): Promise<User> => {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/update-user`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      await throwApiError(response, 'Update user failed');
    }

    return response.json();
  });

export const serverChangePassword = createServerFn({ method: 'POST' })
  .validator(validateWith(changePasswordSchema))
  .handler(async ({ data }): Promise<{ success: boolean }> => {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/change-password`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      await throwApiError(response, 'Change password failed');
    }

    return { success: true };
  });

export const serverRequestPasswordReset = createServerFn({ method: 'POST' })
  .validator(validateWith(requestPasswordResetSchema))
  .handler(async ({ data }): Promise<{ success: boolean }> => {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/request-password-reset`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error('Request password reset failed');
    }

    return { success: true };
  });

export const serverResetPassword = createServerFn({ method: 'POST' })
  .validator(validateWith(resetPasswordSchema))
  .handler(async ({ data }): Promise<{ success: boolean }> => {
    const response = await fetch(`${getApiBaseUrl()}/api/auth/reset-password`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error('Reset password failed');
    }

    return { success: true };
  });
