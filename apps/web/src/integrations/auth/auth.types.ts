export interface User {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  emailVerified: boolean;
  role?: 'admin' | 'user' | null;
  banned?: boolean | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthSession {
  session: Session;
  user: User;
}

export interface SignUpDto {
  email: string;
  password: string;
  name: string;
}

export type SignUpFailureCode =
  | 'REGISTRATION_DISABLED'
  | 'EMAIL_ALREADY_USED'
  | 'RATE_LIMITED'
  | 'VALIDATION_FAILED'
  | 'UNAVAILABLE';

export type SignUpResult =
  | { success: true; token: string; user: User }
  | { success: false; code: SignUpFailureCode };

export interface SignInDto {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export type SignInFailureCode =
  | 'INVALID_CREDENTIALS'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE';

export type SignInResult =
  | { success: true; session: AuthSession }
  | { success: false; code: SignInFailureCode };

export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateUserDto {
  name?: string;
  image?: string;
}

export interface RequestPasswordResetDto {
  email: string;
}

export interface ResetPasswordDto {
  token: string;
  newPassword: string;
}
