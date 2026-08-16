import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  serverSignIn,
  serverSignUp,
  serverSignOut,
  serverGetSession,
  serverUpdateUser,
  serverChangePassword,
} from '@/integrations/auth/auth-server';
import {
  AUTH_SESSION_QUERY_KEY,
  SignInError,
  SignUpError,
} from '@/lib/auth-state';
import { DASHBOARD_RECENT_ACTIVITY_QUERY_KEY } from '@/integrations/api/dashboard/dashboard.hooks';
import { invalidateMany } from '@/integrations/api/query-invalidation';
import { logger } from '@/lib/logger';
import type { SignUpDto, SignInDto, UpdateUserDto, ChangePasswordDto } from '@/integrations/auth/auth.types';

export function useSession() {
  return useQuery({
    queryKey: AUTH_SESSION_QUERY_KEY,
    queryFn: async () => {
      try {
        return await serverGetSession();
      } catch (error) {
        logger.error('[Auth] Client session query failed', error);
        throw error;
      }
    },
    retry: false,
    staleTime: 1000 * 60,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SignInDto) => {
      try {
        const result = await serverSignIn({ data });
        if (!result.success) {
          throw new SignInError(result.code);
        }

        return result.session;
      } catch (error) {
        if (error instanceof SignInError) {
          throw error;
        }

        logger.error('[Auth] Sign-in server function failed', error);
        throw new SignInError('UNAVAILABLE');
      }
    },
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        AUTH_SESSION_QUERY_KEY,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
      ]);
    },
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: SignUpDto) => {
      const result = await serverSignUp({ data });
      if (!result.success) {
        throw new SignUpError(result.code);
      }

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
    },
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => serverSignOut(),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(AUTH_SESSION_QUERY_KEY, null);
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateUserDto) => serverUpdateUser({ data }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordDto) =>
      serverChangePassword({
        data: {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
        },
      }),
  });
}

export function useAuth() {
  const { data: session, isLoading, error } = useSession();
  const signInMutation = useSignIn();
  const signUpMutation = useSignUp();
  const signOutMutation = useSignOut();
  const updateUserMutation = useUpdateUser();
  const changePasswordMutation = useChangePassword();

  return {
    user: session?.user ?? null,
    session: session?.session ?? null,
    isAuthenticated: !!session?.user,
    isLoading,
    error,
    signIn: signInMutation.mutateAsync,
    signUp: signUpMutation.mutateAsync,
    signOut: signOutMutation.mutateAsync,
    updateUser: updateUserMutation.mutateAsync,
    changePassword: changePasswordMutation.mutateAsync,
    isSigningIn: signInMutation.isPending,
    isSigningUp: signUpMutation.isPending,
    isSigningOut: signOutMutation.isPending,
  };
}
