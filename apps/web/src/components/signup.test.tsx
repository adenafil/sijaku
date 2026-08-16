// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SignUpPage, { signUpFormSchema } from './signup';
import { SignUpError } from '@/lib/auth-state';

const mocks = vi.hoisted(() => ({
  signUp: vi.fn(),
  refetch: vi.fn(),
  toastSuccess: vi.fn(),
  registrationStatus: {
    isPending: false,
    isError: false,
    data: { publicRegistrationEnabled: true } as
      | { publicRegistrationEnabled: boolean }
      | undefined,
  },
}));

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    signUp: mocks.signUp,
    isSigningUp: false,
  }),
}));

vi.mock('@/integrations/api/settings/settings.hooks', () => ({
  usePublicRegistrationStatus: () => ({
    ...mocks.registrationStatus,
    refetch: mocks.refetch,
  }),
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

vi.mock('sonner', () => ({
  toast: {
    success: mocks.toastSuccess,
  },
}));

describe('signUpFormSchema', () => {
  it('requires a valid email, a 12-character password, and matching confirmation', () => {
    const result = signUpFormSchema.safeParse({
      name: 'A',
      email: 'invalid',
      password: 'short',
      confirmPassword: 'different',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual(
        expect.arrayContaining([
          'name',
          'email',
          'password',
          'confirmPassword',
        ]),
      );
    }
  });
});

describe('SignUpPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.registrationStatus.isPending = false;
    mocks.registrationStatus.isError = false;
    mocks.registrationStatus.data = { publicRegistrationEnabled: true };
  });

  it('shows the closed state when public registration is disabled', () => {
    mocks.registrationStatus.data = { publicRegistrationEnabled: false };

    render(<SignUpPage />);

    expect(screen.getByText('Registrasi sedang ditutup')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /buat akun/i })).toBeNull();
  });

  it('shows inline validation errors without calling the API', async () => {
    render(<SignUpPage />);

    fireEvent.change(screen.getByLabelText('Nama Lengkap'), {
      target: { value: 'A' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'invalid' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'short' },
    });
    fireEvent.change(screen.getByLabelText('Konfirmasi Password'), {
      target: { value: 'different' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^buat akun$/i }));

    expect(await screen.findByText('Nama lengkap minimal 2 karakter.')).toBeTruthy();
    expect(screen.getByText('Masukkan alamat email yang valid.')).toBeTruthy();
    expect(screen.getByText('Password minimal 12 karakter.')).toBeTruthy();
    expect(screen.getByText('Konfirmasi password tidak cocok.')).toBeTruthy();
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it('switches to the closed state when the API closes registration mid-flow', async () => {
    mocks.signUp.mockRejectedValue(
      new SignUpError('REGISTRATION_DISABLED'),
    );
    render(<SignUpPage />);

    fireEvent.change(screen.getByLabelText('Nama Lengkap'), {
      target: { value: 'Operator Baru' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'operator@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'password-yang-aman' },
    });
    fireEvent.change(screen.getByLabelText('Konfirmasi Password'), {
      target: { value: 'password-yang-aman' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^buat akun$/i }));

    await waitFor(() => {
      expect(screen.getByText('Registrasi sedang ditutup')).toBeTruthy();
    });
  });

  it('shows a retry action when registration availability cannot be loaded', () => {
    mocks.registrationStatus.isError = true;
    mocks.registrationStatus.data = undefined;

    render(<SignUpPage />);
    fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }));

    expect(screen.getByText('Status registrasi belum tersedia')).toBeTruthy();
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });
});
