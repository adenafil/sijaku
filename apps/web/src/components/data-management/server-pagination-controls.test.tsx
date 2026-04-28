// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ServerPaginationControls } from './server-pagination-controls'

afterEach(() => {
  cleanup()
})

describe('ServerPaginationControls', () => {
  it('disables previous buttons on the first page', () => {
    render(
      <ServerPaginationControls
        meta={{
          total: 42,
          totalPages: 2,
          hasPrevPage: false,
          hasNextPage: true,
        }}
        currentPage={1}
        pageSize={25}
        resourceLabel="courses"
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />,
    )

    expect(screen.getByText('Showing 1-25 of 42 courses')).toBeTruthy()
    expect(screen.getByLabelText('Go to first page')).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByLabelText('Go to previous page')).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByLabelText('Go to next page')).toHaveProperty(
      'disabled',
      false,
    )
    expect(screen.getByLabelText('Go to last page')).toHaveProperty(
      'disabled',
      false,
    )
  })

  it('disables all navigation while the list is updating', () => {
    render(
      <ServerPaginationControls
        meta={{
          total: 42,
          totalPages: 2,
          hasPrevPage: true,
          hasNextPage: true,
        }}
        currentPage={2}
        pageSize={25}
        resourceLabel="rooms"
        isUpdating
        onPageChange={vi.fn()}
        onPageSizeChange={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Go to first page')).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByLabelText('Go to previous page')).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByLabelText('Go to next page')).toHaveProperty(
      'disabled',
      true,
    )
    expect(screen.getByLabelText('Go to last page')).toHaveProperty(
      'disabled',
      true,
    )
  })
})
