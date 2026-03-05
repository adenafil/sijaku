import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  serverSignIn,
  serverSignUp,
  serverSignOut,
  serverGetSession,
  serverUpdateUser,
  serverChangePassword,
} from '@/integrations/auth/auth-server';
import type { SignUpDto, SignInDto, UpdateUserDto, ChangePasswordDto } from '@/integrations/auth/auth.types';

const AUTH_KEY = 'auth';

export function useSession() {
  return useQuery({
    queryKey: [AUTH_KEY, 'session'],
    queryFn: () => serverGetSession(),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}

export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SignInDto) => serverSignIn({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AUTH_KEY, 'session'] });
    },
  });
}

export function useSignUp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SignUpDto) => serverSignUp({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AUTH_KEY, 'session'] });
    },
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => serverSignOut(),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData([AUTH_KEY, 'session'], null);
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateUserDto) => serverUpdateUser({ data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AUTH_KEY, 'session'] });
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
