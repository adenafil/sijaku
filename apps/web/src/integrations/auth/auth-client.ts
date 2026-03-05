import { createAuthClient } from 'better-auth/client';

const AUTH_API_URL = import.meta.env.VITE_AUTH_API_URL || 'http://localhost:3000/api/auth';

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
