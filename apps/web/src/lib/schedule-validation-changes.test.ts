import { describe, expect, it } from 'vitest'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import { buildValidateScheduleChanges } from '@/lib/schedule-validation-changes'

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

function createSchedule(schedule: ScheduleEntry[]): ScheduleData {
  return {
    fitness: 0,
    hardViolations: 0,
    softViolations: 0,
    iterations: 0,
    schedule,
  }
}

describe('buildValidateScheduleChanges', () => {
  it('creates update payloads for moved entries', () => {
    const baseEntry = createEntry()
    const currentEntry = createEntry({
      room: 'B3-R3',
      timeSlot: {
        period: 7,
        day: 'Tuesday',
        startTime: '12:30',
        endTime: '15:50',
      },
      _meta: {
        scheduleId: 'schedule-1',
        courseId: 'course-1',
        lecturerId: 'lecturer-1',
        roomId: 'room-3',
        optimizationId: 'opt-1',
      },
    })

    const changes = buildValidateScheduleChanges(
      createSchedule([baseEntry]),
      createSchedule([currentEntry]),
      new Map([
        ['B3-R2', 'room-1'],
        ['B3-R3', 'room-3'],
      ]),
    )

    expect(changes).toEqual([
      {
        action: 'update',
        scheduleId: 'schedule-1',
        data: {
          day: 'TUESDAY',
          startSlot: 7,
          roomId: 'room-3',
        },
      },
    ])
  })

  it('creates delete payloads for removed entries', () => {
    const baseEntry = createEntry()

    const changes = buildValidateScheduleChanges(
      createSchedule([baseEntry]),
      createSchedule([]),
      new Map([['B3-R2', 'room-1']]),
    )

    expect(changes).toEqual([
      {
        action: 'delete',
        scheduleId: 'schedule-1',
      },
    ])
  })

  it('returns no changes for identical schedules', () => {
    const entry = createEntry()

    const changes = buildValidateScheduleChanges(
      createSchedule([entry]),
      createSchedule([entry]),
      new Map([['B3-R2', 'room-1']]),
    )

    expect(changes).toEqual([])
  })
})
