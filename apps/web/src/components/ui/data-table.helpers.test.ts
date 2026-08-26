import { describe, expect, it } from 'vitest'

import {
  getBulkDeleteSummary,
  resolveBulkDeleteSelection,
} from './data-table.helpers'

describe('data-table.helpers', () => {
  it('formats a full success summary', () => {
    expect(
      getBulkDeleteSummary(
        {
          count: 100,
        },
        'courses',
        100,
      ),
    ).toBe('100 courses deleted successfully')
  })

  it('formats a summary when some records are no longer available', () => {
    expect(
      getBulkDeleteSummary(
        {
          count: 83,
        },
        'lecturers',
        100,
      ),
    ).toBe('83 lecturers deleted; 17 no longer available')
  })

  it('waits for the async delete result before clearing the selection', async () => {
    let resolveDelete: ((value: any) => void) | undefined
    const deleteItems = () =>
      new Promise<any>((resolve) => {
        resolveDelete = resolve
      })

    const pending = resolveBulkDeleteSelection(['1', '2'], deleteItems)
    let settled = false
    void pending.then(() => {
      settled = true
    })

    await Promise.resolve()
    expect(settled).toBe(false)

    resolveDelete?.({
      count: 2,
    })

    await expect(pending).resolves.toEqual({
      result: {
        count: 2,
      },
      remainingIds: [],
    })
  })

  it('does not clear the selection when deletion fails', async () => {
    const selectedIds = new Set(['1', '2'])
    const deleteItems = () => Promise.reject(new Error('Delete failed'))

    await expect(resolveBulkDeleteSelection(selectedIds, deleteItems)).rejects.toThrow(
      'Delete failed',
    )
    expect(Array.from(selectedIds)).toEqual(['1', '2'])
  })
})
