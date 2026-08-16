import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DASHBOARD_RECENT_ACTIVITY_QUERY_KEY } from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import {
  createManagedUser,
  getManagedUsers,
  resetManagedUserPassword,
  updateManagedUserRole,
  updateManagedUserStatus,
} from './users.api';
import type {
  CreateManagedUserDto,
  ManagedUserFilters,
  ResetManagedUserPasswordDto,
  UpdateManagedUserRoleDto,
  UpdateManagedUserStatusDto,
} from './users.types';

export const managedUserKeys = {
  all: ['managed-users'] as const,
  list: (filters: ManagedUserFilters) =>
    ['managed-users', 'list', filters] as const,
};

export function useManagedUsers(filters: ManagedUserFilters) {
  return useQuery({
    queryKey: managedUserKeys.list(filters),
    queryFn: () => getManagedUsers({ data: filters }),
    staleTime: 30_000,
  });
}

function useManagedUserMutation<T>(mutationFn: (data: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        managedUserKeys.all,
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
      ]);
    },
  });
}

export const useCreateManagedUser = () =>
  useManagedUserMutation((data: CreateManagedUserDto) =>
    createManagedUser({ data }),
  );

export const useUpdateManagedUserRole = () =>
  useManagedUserMutation((data: UpdateManagedUserRoleDto) =>
    updateManagedUserRole({ data }),
  );

export const useUpdateManagedUserStatus = () =>
  useManagedUserMutation((data: UpdateManagedUserStatusDto) =>
    updateManagedUserStatus({ data }),
  );

export const useResetManagedUserPassword = () =>
  useManagedUserMutation((data: ResetManagedUserPasswordDto) =>
    resetManagedUserPassword({ data }),
  );
