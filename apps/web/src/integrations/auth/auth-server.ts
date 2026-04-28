import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';
import type {
  AuthSession,
  ChangePasswordDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
  SignInDto,
  SignUpDto,
  UpdateUserDto,
} from './auth.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';

interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Copies backend Set-Cookie headers into the TanStack Start response so auth
 * mutations update the browser session after server-side proxy calls.
 */
function forwardCookies(response: Response) {
  const setCookieHeader = response.headers.get('set-cookie');
  if (setCookieHeader) {
    const resHeaders = getResponseHeaders();
    // Handle multiple cookies
    const cookies = setCookieHeader.split(',');
    cookies.forEach(cookie => {
      resHeaders.append('set-cookie', cookie.trim());
    });
  }
}

export const serverSignUp = createServerFn({ method: 'POST' })
  .inputValidator((data: SignUpDto) => data)
  .handler(async ({ data }): Promise<AuthSession> => {
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/sign-up/email`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
      body: JSON.stringify(data),
    });

    // Forward cookies from backend to client
    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Sign up failed' }));
      throw new Error(error.message || 'Sign up failed');
    }

    return response.json();
  });

export const serverSignIn = createServerFn({ method: 'POST' })
  .inputValidator((data: SignInDto) => data)
  .handler(async ({ data }): Promise<AuthSession> => {
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
      body: JSON.stringify(data),
    });

    // Forward cookies from backend to client
    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Invalid credentials' }));
      throw new Error(error.message || 'Invalid credentials');
    }

    return response.json();
  });

export const serverSignOut = createServerFn({ method: 'POST' })
  .handler(async (): Promise<{ success: boolean }> => {
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/sign-out`, {
      method: 'POST',
      headers: {
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
    });

    // Forward cookies from backend to client (usually clears the session cookie)
    forwardCookies(response);

    if (!response.ok && response.status !== 401) {
      throw new Error('Sign out failed');
    }

    return { success: true };
  });

export const serverGetSession = createServerFn({ method: 'GET' })
  .handler(async (): Promise<AuthSession | null> => {
    try {
      const headers = getRequestHeaders();
      const response = await fetch(`${API_URL}/api/auth/get-session`, {
        headers: {
          'Content-Type': 'application/json',
          'Cookie': headers.get('cookie') || '',
          'Origin': 'http://localhost:3000',
        },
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
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/update-user`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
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
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/change-password`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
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
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/request-password-reset`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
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
    const headers = getRequestHeaders();
    const response = await fetch(`${API_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Cookie': headers.get('cookie') || '',
        'Origin': 'http://localhost:3000',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error('Reset password failed');
    }

    return { success: true };
  });
