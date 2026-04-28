import { describe, expect, it } from 'vitest'

import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import {
  getScheduleDataPlacementSignature,
  shouldApplyIncomingScheduleData,
} from '@/components/schedule/schedule-data-sync'

function createEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'EM13WM53',
    className: 'Pengolahan dan Pengelolaan Material Limbah',
    class: 'MR-7-SIG',
    prodi: 'S1 Manajemen Rekayasa',
    lecturers: ['HDP'],
    room: 'B3-R1',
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

function createScheduleData(schedule: ScheduleEntry[]): ScheduleData {
  return {
    fitness: 0,
    hardViolations: 0,
    softViolations: 0,
    iterations: 1,
    schedule,
  }
}

describe('schedule data sync helpers', () => {
  it('keeps placement signatures stable when schedule order changes', () => {
    const first = createEntry()
    const second = createEntry({
      classId: 'EM13WM54',
      className: 'Sistem Produksi',
      class: 'MR-8-SIG',
      room: 'B3-R2',
      _meta: {
        scheduleId: 'schedule-2',
        courseId: 'course-2',
        lecturerId: 'lecturer-2',
        roomId: 'room-2',
        optimizationId: 'opt-1',
      },
    })

    expect(getScheduleDataPlacementSignature(createScheduleData([first, second]))).toBe(
      getScheduleDataPlacementSignature(createScheduleData([second, first])),
    )
  })

  it('changes placement signature when room changes from B3-R1 to B3-R2', () => {
    const current = createScheduleData([createEntry()])
    const moved = createScheduleData([
      createEntry({
        room: 'B3-R2',
        _meta: {
          scheduleId: 'schedule-1',
          courseId: 'course-1',
          lecturerId: 'lecturer-1',
          roomId: 'room-2',
          optimizationId: 'opt-1',
        },
      }),
    ])

    expect(getScheduleDataPlacementSignature(current)).not.toBe(
      getScheduleDataPlacementSignature(moved),
    )
  })

  it('changes placement signature when start time changes', () => {
    const current = createScheduleData([createEntry()])
    const moved = createScheduleData([
      createEntry({
        timeSlot: {
          period: 5,
          day: 'Monday',
          startTime: '10:50',
          endTime: '14:10',
        },
      }),
    ])

    expect(getScheduleDataPlacementSignature(current)).not.toBe(
      getScheduleDataPlacementSignature(moved),
    )
  })

  it('does not apply incoming data that is unchanged, empty, pending, or saving', () => {
    expect(
      shouldApplyIncomingScheduleData({
        incomingSignature: 'signature-a',
        lastAppliedSignature: 'signature-a',
        hasPendingChanges: false,
        isSaving: false,
      }),
    ).toBe(false)

    expect(
      shouldApplyIncomingScheduleData({
        incomingSignature: 'signature-b',
        lastAppliedSignature: 'signature-a',
        hasPendingChanges: true,
        isSaving: false,
      }),
    ).toBe(false)

    expect(
      shouldApplyIncomingScheduleData({
        incomingSignature: 'signature-b',
        lastAppliedSignature: 'signature-a',
        hasPendingChanges: false,
        isSaving: true,
      }),
    ).toBe(false)

    expect(
      shouldApplyIncomingScheduleData({
        incomingSignature: 'none',
        lastAppliedSignature: null,
        hasPendingChanges: false,
        isSaving: false,
      }),
    ).toBe(false)
  })

  it('applies new server data when there are no pending changes and no save in flight', () => {
    expect(
      shouldApplyIncomingScheduleData({
        incomingSignature: 'signature-b',
        lastAppliedSignature: 'signature-a',
        hasPendingChanges: false,
        isSaving: false,
      }),
    ).toBe(true)
  })
})
