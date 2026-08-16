export type ManagedUserRole = 'admin' | 'user';

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: ManagedUserRole;
  banned: boolean;
  banReason?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { sessions: number };
}

export interface ManagedUserFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: ManagedUserRole;
  status?: 'active' | 'inactive';
}

export interface ManagedUsersResponse {
  data: ManagedUser[];
  meta: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface CreateManagedUserDto {
  name: string;
  email: string;
  password: string;
  role: ManagedUserRole;
}

export interface UpdateManagedUserRoleDto {
  id: string;
  role: ManagedUserRole;
}

export interface UpdateManagedUserStatusDto {
  id: string;
  active: boolean;
  reason?: string;
}

export interface ResetManagedUserPasswordDto {
  id: string;
  newPassword: string;
}
