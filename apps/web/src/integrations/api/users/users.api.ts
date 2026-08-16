import { createServerFn } from '@tanstack/react-start';
import { apiFetchJson } from '../server-api-client';
import {
  createManagedUserSchema,
  listManagedUsersSchema,
  resetManagedUserPasswordSchema,
  updateManagedUserRoleSchema,
  updateManagedUserStatusSchema,
  validateWith,
} from '../server-function-schemas';
import type {
  CreateManagedUserDto,
  ManagedUser,
  ManagedUserFilters,
  ManagedUsersResponse,
  ResetManagedUserPasswordDto,
  UpdateManagedUserRoleDto,
  UpdateManagedUserStatusDto,
} from './users.types';

const BASE_URL = '/users';

export const getManagedUsers = createServerFn({ method: 'GET' })
  .validator(validateWith(listManagedUsersSchema))
  .handler(
    async ({
      data,
    }: {
      data: ManagedUserFilters;
    }): Promise<ManagedUsersResponse> => {
      const params = new URLSearchParams();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== '') params.set(key, String(value));
      });
      return apiFetchJson<ManagedUsersResponse>(
        `${BASE_URL}?${params.toString()}`,
        {
          errorMessage: 'Failed to fetch users',
        },
      );
    },
  );

export const createManagedUser = createServerFn({ method: 'POST' })
  .validator(validateWith(createManagedUserSchema))
  .handler(
    async ({ data }: { data: CreateManagedUserDto }): Promise<ManagedUser> =>
      apiFetchJson<ManagedUser>(BASE_URL, {
        method: 'POST',
        body: JSON.stringify(data),
        forwardCookies: true,
        errorMessage: 'Failed to create user',
      }),
  );

export const updateManagedUserRole = createServerFn({ method: 'POST' })
  .validator(validateWith(updateManagedUserRoleSchema))
  .handler(
    async ({
      data,
    }: {
      data: UpdateManagedUserRoleDto;
    }): Promise<ManagedUser> =>
      apiFetchJson<ManagedUser>(`${BASE_URL}/${data.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: data.role }),
        forwardCookies: true,
        errorMessage: 'Failed to update user role',
      }),
  );

export const updateManagedUserStatus = createServerFn({ method: 'POST' })
  .validator(validateWith(updateManagedUserStatusSchema))
  .handler(
    async ({
      data,
    }: {
      data: UpdateManagedUserStatusDto;
    }): Promise<ManagedUser> =>
      apiFetchJson<ManagedUser>(`${BASE_URL}/${data.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active: data.active, reason: data.reason }),
        forwardCookies: true,
        errorMessage: 'Failed to update user status',
      }),
  );

export const resetManagedUserPassword = createServerFn({ method: 'POST' })
  .validator(validateWith(resetManagedUserPasswordSchema))
  .handler(
    async ({
      data,
    }: {
      data: ResetManagedUserPasswordDto;
    }): Promise<{ success: boolean }> =>
      apiFetchJson<{ success: boolean }>(
        `${BASE_URL}/${data.id}/reset-password`,
        {
          method: 'POST',
          body: JSON.stringify({ newPassword: data.newPassword }),
          forwardCookies: true,
          errorMessage: 'Failed to reset user password',
        },
      ),
  );
