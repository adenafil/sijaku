// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DataTable } from './data-table'

const columns = [
  {
    key: 'name',
    header: 'Name',
    cell: (item: { id: string; name: string }) => item.name,
  },
]

describe('DataTable bulk delete', () => {
  it('clears the previous batch selection after a successful delete', async () => {
    const onDeleteItems = vi.fn().mockResolvedValue({ count: 2 })
    const firstBatch = [
      { id: '1', name: 'First' },
      { id: '2', name: 'Second' },
    ]
    const nextBatch = [
      { id: '3', name: 'Third' },
      { id: '4', name: 'Fourth' },
    ]
    const { rerender } = render(
      <DataTable
        data={firstBatch}
        columns={columns}
        onDeleteItems={onDeleteItems}
      />,
    )

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all on page' }))
    expect(screen.getByText('2 selected')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Delete Selected' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete 2 Items' }))

    await waitFor(() => {
      expect(onDeleteItems).toHaveBeenCalledWith(['1', '2'])
      expect(screen.queryByText('2 selected')).toBeNull()
    })

    rerender(
      <DataTable
        data={nextBatch}
        columns={columns}
        onDeleteItems={onDeleteItems}
      />,
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all on page' }))

    expect(screen.getByText('2 selected')).toBeTruthy()
    expect(screen.queryByText('4 selected')).toBeNull()
  })
})
