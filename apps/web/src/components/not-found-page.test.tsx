// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { NotFoundPage } from './not-found-page';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    children: ReactNode;
    to: string;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

describe('NotFoundPage', () => {
  it('explains that the requested page is unavailable', () => {
    render(<NotFoundPage />);

    expect(
      screen.getByRole('heading', { name: 'Halaman tidak ditemukan.' }),
    ).toBeTruthy();
    expect(screen.getByText(/mungkin salah, telah dipindahkan/i)).toBeTruthy();
  });

  it('provides working routes back to the application root', () => {
    render(<NotFoundPage />);

    expect(
      screen
        .getByRole('link', { name: 'Kembali ke beranda' })
        .getAttribute('href'),
    ).toBe('/');
    expect(
      screen
        .getByRole('link', { name: 'SIJAKU, kembali ke beranda' })
        .getAttribute('href'),
    ).toBe('/');
  });
});
