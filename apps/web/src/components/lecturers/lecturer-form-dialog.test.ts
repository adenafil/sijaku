import { describe, expect, it } from 'vitest'
import {
  buildRowsFromLecturer,
  expandRowsToUnavailabilities,
  groupUnavailabilitiesToRows,
  validateLecturerFormData,
  validateUnavailabilityRows,
} from './lecturer-form-dialog'

describe('lecturer form validation', () => {
  it('blocks an empty add form with required lecturer field messages', () => {
    const validation = validateLecturerFormData({
      code: '',
      name: '   ',
      prodiId: '',
    })

    expect(validation.issues).toEqual([
      'Lecturer code is required.',
      'Lecturer name is required.',
      'Program Studi is required.',
    ])
  })
})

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

  it('treats zero rows as a valid optional unavailability state', () => {
    const validation = validateUnavailabilityRows([])

    expect(validation.issues).toEqual([])
    expect(validation.rowErrors).toEqual({})
  })

  it('expands zero rows into zero generated entries', () => {
    expect(expandRowsToUnavailabilities([])).toEqual([])
  })

  it('does not create a fallback blank row when a lecturer has no unavailability', () => {
    expect(
      buildRowsFromLecturer({
        id: 'lecturer-1',
        code: 'L001',
        name: 'Lecturer One',
        prodiId: 'prodi-1',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        unavailabilities: [],
      }),
    ).toEqual([])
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
