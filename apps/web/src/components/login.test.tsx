// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import LoginPage from './login'
import { SignInError } from '@/lib/auth-state'

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({
    signIn: mocks.signIn,
    isSigningIn: false,
  }),
}))

vi.mock('@/integrations/api/settings/settings.hooks', () => ({
  usePublicRegistrationStatus: () => ({
    data: { publicRegistrationEnabled: false },
  }),
}))

vi.mock('@tanstack/react-router', () => ({
  useSearch: () => ({}),
}))

vi.mock('sonner', () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}))

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows a safe credential message without a duplicate toast', async () => {
    mocks.signIn.mockRejectedValue(new SignInError('INVALID_CREDENTIALS'))
    render(<LoginPage />)

    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'admin@uisi.ac.id' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong-password' },
    })
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!)

    expect(
      await screen.findByText('Email atau kata sandi tidak sesuai.'),
    ).toBeTruthy()
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it('sanitizes serialized errors and clears the alert when input changes', async () => {
    mocks.signIn.mockRejectedValue(
      new Error('{"t":25,"c":"$TSR/Error","message":"AUTH_EXPIRED"}'),
    )
    render(<LoginPage />)

    const emailInput = screen.getByLabelText('Email Address')
    fireEvent.change(emailInput, {
      target: { value: 'admin@uisi.ac.id' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong-password' },
    })
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form')!)

    expect(
      await screen.findByText('Login belum dapat diproses. Silakan coba kembali.'),
    ).toBeTruthy()
    expect(screen.queryByText(/\$TSR\/Error/)).toBeNull()

    fireEvent.change(emailInput, {
      target: { value: 'other@uisi.ac.id' },
    })

    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })
})
