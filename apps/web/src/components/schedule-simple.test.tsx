import { describe, expect, it } from 'vitest'
import {
  VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX,
  buildScheduleSimpleSegments,
  filterScheduleByBasis,
  getNextFindIndex,
  getOrderedFindMatches,
  getTipDialogState,
  getTipDismissStorageKey,
  isBreakDropTargetTime,
  persistTipDismissForSession,
} from '@/components/schedule-simple'
import type { ScheduleEntry } from '@/lib/schedule-types'

function createCrossBreakEntry(): ScheduleEntry {
  return {
    classId: 'MAT101',
    className: 'Matematika Diskret',
    class: 'IF-1A',
    prodi: 'S1 Informatika',
    lecturers: ['Dr. Test'],
    room: 'R-101',
    timeSlot: {
      period: 5,
      day: 'Monday',
      startTime: '10:50',
      endTime: '13:20',
    },
    sks: 2,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 50,
    isOverflowToLab: false,
  }
}

function createStorage(initial: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> {
  const entries = new Map(Object.entries(initial))

  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value)
    },
  }
}

function createFindEntry({
  classId,
  className,
  day,
  startTime,
  endTime,
  room,
}: {
  classId: string
  className: string
  day: string
  startTime: string
  endTime: string
  room: string
}): ScheduleEntry {
  return {
    classId,
    className,
    class: 'IF-1A',
    prodi: 'S1 Informatika',
    lecturers: ['Dr. Test'],
    room,
    timeSlot: {
      period: 1,
      day,
      startTime,
      endTime,
    },
    sks: 2,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
  }
}

describe('ScheduleSimple helpers', () => {
  it('marks break start times as invalid drop targets', () => {
    expect(isBreakDropTargetTime('11:40')).toBe(true)
    expect(isBreakDropTargetTime('15:00')).toBe(true)
    expect(isBreakDropTargetTime('18:00')).toBe(true)

    expect(isBreakDropTargetTime('12:30')).toBe(false)
    expect(isBreakDropTargetTime('15:30')).toBe(false)
    expect(isBreakDropTargetTime('18:30')).toBe(false)
  })

  it('builds split segments for cross-break entries', () => {
    const segments = buildScheduleSimpleSegments([createCrossBreakEntry()])

    expect(segments).toHaveLength(2)
    expect(segments.map((segment) => segment.startTime)).toEqual(['10:50', '12:30'])
    expect(segments.map((segment) => segment.endTime)).toEqual(['11:40', '13:20'])
    expect(segments[0]?.isContinuation).toBe(false)
    expect(segments[1]?.isContinuation).toBe(true)
    expect(segments[0]?.segmentIndex).toBe(0)
    expect(segments[1]?.segmentIndex).toBe(1)
    expect(segments[0]?.segmentCount).toBe(2)
    expect(segments[1]?.segmentCount).toBe(2)
  })

  it('orders find matches by day, start time, room, and stable fallbacks', () => {
    const entries = [
      createFindEntry({
        classId: 'CLS-3',
        className: 'Zoologi',
        day: 'Tuesday',
        startTime: '08:20',
        endTime: '10:00',
        room: 'R-202',
      }),
      createFindEntry({
        classId: 'CLS-2',
        className: 'Algoritma B',
        day: 'Monday',
        startTime: '07:30',
        endTime: '09:10',
        room: 'R-102',
      }),
      createFindEntry({
        classId: 'CLS-1',
        className: 'Algoritma A',
        day: 'Monday',
        startTime: '07:30',
        endTime: '09:10',
        room: 'R-102',
      }),
      createFindEntry({
        classId: 'CLS-4',
        className: 'Basis Data',
        day: 'Monday',
        startTime: '09:10',
        endTime: '10:50',
        room: 'R-101',
      }),
      createFindEntry({
        classId: 'CLS-5',
        className: 'Kalkulus',
        day: 'Monday',
        startTime: '07:30',
        endTime: '09:10',
        room: 'R-101',
      }),
    ]

    const ordered = getOrderedFindMatches(entries)

    expect(
      ordered.map((entry) => `${entry.timeSlot.day}|${entry.timeSlot.startTime}|${entry.room}|${entry.classId}`),
    ).toEqual([
      'Monday|07:30|R-101|CLS-5',
      'Monday|07:30|R-102|CLS-1',
      'Monday|07:30|R-102|CLS-2',
      'Monday|09:10|R-101|CLS-4',
      'Tuesday|08:20|R-202|CLS-3',
    ])
  })

  it('wraps find navigation back to the first item after the last match', () => {
    expect(getNextFindIndex(0, 3)).toBe(1)
    expect(getNextFindIndex(1, 3)).toBe(2)
    expect(getNextFindIndex(2, 3)).toBe(0)
    expect(getNextFindIndex(0, 1)).toBe(0)
    expect(getNextFindIndex(0, 0)).toBe(0)
  })

  it('filters schedule entries by class, lecturer, and room basis', () => {
    const entries = [
      {
        ...createFindEntry({
          classId: 'CLS-1',
          className: 'Algoritma A',
          day: 'Monday',
          startTime: '07:30',
          endTime: '09:10',
          room: 'R-101',
        }),
        class: 'IF-1A, IF-1B',
        lecturers: ['Dr. Alpha', 'Dr. Beta'],
      },
      {
        ...createFindEntry({
          classId: 'CLS-2',
          className: 'Basis Data',
          day: 'Tuesday',
          startTime: '09:10',
          endTime: '10:50',
          room: 'R-202',
        }),
        class: 'IF-2A',
        lecturers: ['Dr. Gamma'],
      },
    ]

    expect(filterScheduleByBasis(entries, 'class', 'IF-1B')).toEqual([entries[0]])
    expect(filterScheduleByBasis(entries, 'lecturer', 'Dr. Gamma')).toEqual([entries[1]])
    expect(filterScheduleByBasis(entries, 'room', 'R-101')).toEqual([entries[0]])
    expect(filterScheduleByBasis(entries, 'class', '')).toEqual([])
  })
})

describe('ScheduleSimple tip state helpers', () => {
  it('uses a dedicated localStorage key prefix for view-simple', () => {
    expect(getTipDismissStorageKey('session-a')).toBe(`${VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX}:session-a`)
    expect(getTipDismissStorageKey('session-a')).not.toBe('view-complex-tip-dismissed:session-a')
  })

  it('opens tip by default for active session when no dismiss flag exists', () => {
    const storage = createStorage()
    const state = getTipDialogState('session-a', storage)

    expect(state.isTipDismissed).toBe(false)
    expect(state.isTipDialogOpen).toBe(true)
  })

  it('keeps tip closed when session already dismissed it', () => {
    const storage = createStorage({ [getTipDismissStorageKey('session-a')]: '1' })
    const state = getTipDialogState('session-a', storage)

    expect(state.isTipDismissed).toBe(true)
    expect(state.isTipDialogOpen).toBe(false)
  })

  it('reopens tip on next mount if user only closes dialog without dismissing', () => {
    const storage = createStorage()
    const stateAfterFirstMount = getTipDialogState('session-a', storage)
    const stateAfterNextMount = getTipDialogState('session-a', storage)

    expect(stateAfterFirstMount.isTipDialogOpen).toBe(true)
    expect(stateAfterNextMount.isTipDialogOpen).toBe(true)
  })

  it('persists dismiss flag only for the active session id', () => {
    const storage = createStorage()

    expect(persistTipDismissForSession('session-a', storage)).toBe(true)
    expect(getTipDialogState('session-a', storage).isTipDialogOpen).toBe(false)
    expect(getTipDialogState('session-b', storage).isTipDialogOpen).toBe(true)
  })

  it('does not persist dismiss flag when session is missing', () => {
    const storage = createStorage()

    expect(persistTipDismissForSession(null, storage)).toBe(false)
    expect(getTipDialogState(null, storage)).toEqual({
      isTipDismissed: false,
      isTipDialogOpen: false,
    })
  })
})
