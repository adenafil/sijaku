import { describe, expect, it } from 'vitest'
import {
  expandRowsToUnavailabilities,
  groupUnavailabilitiesToRows,
  validateUnavailabilityRows,
} from './lecturer-form-dialog'

describe('lecturer unavailability helpers', () => {
  it('groups entries with the same slot range into one multi-day row', () => {
    const rows = groupUnavailabilitiesToRows([
      { day: 'FRIDAY', startSlot: 1, endSlot: 9 },
      { day: 'MONDAY', startSlot: 1, endSlot: 9 },
      { day: 'TUESDAY', startSlot: 1, endSlot: 9 },
    ])

    expect(rows).toHaveLength(1)
    expect(rows[0]?.days).toEqual(['MONDAY', 'TUESDAY', 'FRIDAY'])
    expect(rows[0]?.startSlot).toBe(1)
    expect(rows[0]?.endSlot).toBe(9)
  })

  it('keeps different slot ranges as separate rows', () => {
    const rows = groupUnavailabilitiesToRows([
      { day: 'MONDAY', startSlot: 1, endSlot: 9 },
      { day: 'TUESDAY', startSlot: 10, endSlot: 11 },
    ])

    expect(rows).toHaveLength(2)
    expect(rows[0]?.days).toEqual(['MONDAY'])
    expect(rows[1]?.days).toEqual(['TUESDAY'])
  })

  it('expands one multi-day row into one item per day in stable order', () => {
    const items = expandRowsToUnavailabilities([
      {
        id: 'row-1',
        days: ['FRIDAY', 'MONDAY', 'WEDNESDAY'],
        startSlot: 1,
        endSlot: 9,
      },
    ])

    expect(items).toEqual([
      { day: 'MONDAY', startSlot: 1, endSlot: 9 },
      { day: 'WEDNESDAY', startSlot: 1, endSlot: 9 },
      { day: 'FRIDAY', startSlot: 1, endSlot: 9 },
    ])
  })

  it('rejects overlap on the same day but allows the same time on different days', () => {
    const overlap = validateUnavailabilityRows([
      { id: 'row-1', days: ['MONDAY'], startSlot: 1, endSlot: 4 },
      { id: 'row-2', days: ['MONDAY'], startSlot: 4, endSlot: 6 },
    ])

    expect(overlap.issues).toContain('Overlapping ranges on the same day are not allowed.')
    expect(overlap.rowErrors['row-1']).toContain('Overlaps with another range on Monday.')
    expect(overlap.rowErrors['row-2']).toContain('Overlaps with another range on Monday.')

    const differentDays = validateUnavailabilityRows([
      { id: 'row-1', days: ['MONDAY'], startSlot: 1, endSlot: 4 },
      { id: 'row-2', days: ['TUESDAY'], startSlot: 1, endSlot: 4 },
    ])

    expect(differentDays.issues).toEqual([])
    expect(differentDays.rowErrors).toEqual({})
  })
})
