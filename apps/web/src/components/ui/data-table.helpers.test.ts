import { describe, expect, it } from 'vitest'

import {
  getBulkDeleteSummary,
  getRemainingSelectedIds,
  resolveBulkDeleteSelection,
} from './data-table.helpers'

describe('data-table.helpers', () => {
  it('keeps failed ids selected after partial bulk delete', () => {
    const remaining = getRemainingSelectedIds(['1', '2', '3'], {
      requested: 3,
      processed: 3,
      deleted: 2,
      failed: 1,
      results: [
        { id: '1', success: true },
        { id: '2', success: false, message: 'Record not found' },
        { id: '3', success: true },
      ],
    })

    expect(remaining).toEqual(['2'])
  })

  it('formats a full success summary', () => {
    expect(
      getBulkDeleteSummary(
        {
          requested: 100,
          processed: 100,
          deleted: 100,
          failed: 0,
          results: [],
        },
        'courses',
      ),
    ).toBe('100 courses deleted successfully')
  })

  it('formats a partial success summary', () => {
    expect(
      getBulkDeleteSummary(
        {
          requested: 100,
          processed: 100,
          deleted: 83,
          failed: 17,
          results: [],
        },
        'lecturers',
      ),
    ).toBe('83 deleted, 17 failed')
  })

  it('waits for the async delete result before clearing successful ids', async () => {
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
      requested: 2,
      processed: 2,
      deleted: 1,
      failed: 1,
      results: [
        { id: '1', success: true },
        { id: '2', success: false, message: 'Record not found' },
      ],
    })

    await expect(pending).resolves.toEqual({
      result: {
        requested: 2,
        processed: 2,
        deleted: 1,
        failed: 1,
        results: [
          { id: '1', success: true },
          { id: '2', success: false, message: 'Record not found' },
        ],
      },
      remainingIds: ['2'],
    })
  })
})
