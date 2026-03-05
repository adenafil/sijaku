import { createAuthClient } from 'better-auth/client';

// Use relative URL to go through Vite proxy
const AUTH_API_URL = '/api/auth';

export const authClient = createAuthClient({
  baseURL: AUTH_API_URL,
});

export const {
  signUp,
  signIn,
  signOut,
  getSession,
  updateUser,
  changePassword,
  forgetPassword,
  resetPassword,
} = authClient;

export type AuthClient = typeof authClient;
