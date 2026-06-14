import { createServerFn } from '@tanstack/react-start';
import { throwApiError } from '@/lib/auth-state';
import {
  apiFetchJson,
  forwardSetCookieHeaders,
  getApiBaseUrl,
  getAuthHeaders,
} from '../api/server-api-client';
import type {
  AuthSession,
  ChangePasswordDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
  SignInDto,
  SignUpDto,
  UpdateUserDto,
} from './auth.types';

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
  .inputValidator((data: SignUpDto) => data)
  .handler(async ({ data }): Promise<AuthSession> => {
    return apiFetchJson<AuthSession>('/api/auth/sign-up/email', {
      method: 'POST',
      body: JSON.stringify(data),
      errorMessage: 'Sign up failed',
      forwardCookies: true,
    });
  });

export const serverSignIn = createServerFn({ method: 'POST' })
  .inputValidator((data: SignInDto) => data)
  .handler(async ({ data }): Promise<AuthSession> => {
    return apiFetchJson<AuthSession>('/api/auth/sign-in/email', {
      method: 'POST',
      body: JSON.stringify(data),
      errorMessage: 'Invalid credentials',
      forwardCookies: true,
    });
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

      if (!response.ok) {
        return null;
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

      return JSON.parse(text) as AuthSession;
    } catch {
      return null;
    }
  });

export const serverUpdateUser = createServerFn({ method: 'POST' })
  .inputValidator((data: UpdateUserDto) => data)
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
  .inputValidator((data: ChangePasswordDto) => data)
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
  .inputValidator((data: RequestPasswordResetDto) => data)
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
  .inputValidator((data: ResetPasswordDto) => data)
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
