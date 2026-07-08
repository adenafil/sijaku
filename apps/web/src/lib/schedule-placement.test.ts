import { describe, expect, it } from 'vitest'
import type { ScheduleEntry } from '@/lib/schedule-types'
import { validateSchedulePlacement } from '@/lib/schedule-placement'

function createEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'EM13WM53',
    className: 'Pengolahan dan Pengelolaan Material Limbah',
    class: 'MR-7-SIG',
    prodi: 'S1 Manajemen Rekayasa',
    lecturers: ['HDP'],
    room: 'B3-R2',
    timeSlot: {
      period: 4,
      day: 'Monday',
      startTime: '10:00',
      endTime: '13:20',
    },
    sks: 3,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 50,
    isOverflowToLab: false,
    _meta: {
      scheduleId: 'schedule-1',
      courseId: 'course-1',
      lecturerId: 'lecturer-1',
      roomId: 'room-1',
      optimizationId: 'opt-1',
    },
    ...overrides,
  }
}

describe('validateSchedulePlacement', () => {
  it('accepts a valid placement', () => {
    const entry = createEntry()
    const result = validateSchedulePlacement({
      schedule: [entry],
      candidate: {
        ...entry,
        room: 'B3-R3',
        timeSlot: { ...entry.timeSlot, day: 'Tuesday', startTime: '13:20', endTime: '16:40' },
      },
      ignoredIdentities: new Set([entry._meta!.scheduleId!]),
    })

    expect(result.valid).toBe(true)
    expect(result.code).toBe('ok')
  })

  it('rejects room conflicts on the same day and time', () => {
    const entry = createEntry()
    const conflict = createEntry({
      classId: 'OTHER',
      className: 'Konflik',
      class: 'MR-8-SIG',
      _meta: {
        scheduleId: 'schedule-2',
        courseId: 'course-2',
        lecturerId: 'lecturer-2',
        roomId: 'room-1',
        optimizationId: 'opt-1',
      },
    })

    const result = validateSchedulePlacement({
      schedule: [entry, conflict],
      candidate: entry,
      ignoredIdentities: new Set([entry._meta!.scheduleId!]),
    })

    expect(result.valid).toBe(false)
    expect(result.code).toBe('room-conflict')
  })

  it('rejects break-time starts', () => {
    const entry = createEntry({
      timeSlot: {
        period: 6,
        day: 'Monday',
        startTime: '11:40',
        endTime: '13:20',
      },
    })

    const result = validateSchedulePlacement({
      schedule: [],
      candidate: entry,
    })

    expect(result.valid).toBe(false)
    expect(result.code).toBe('break-time')
  })

  it('rejects placements that exceed the day boundary', () => {
    const entry = createEntry({
      timeSlot: {
        period: 16,
        day: 'Monday',
        startTime: '20:10',
        endTime: '21:40',
      },
    })

    const result = validateSchedulePlacement({
      schedule: [],
      candidate: entry,
    })

    expect(result.valid).toBe(false)
    expect(result.code).toBe('out-of-bounds')
  })
})
