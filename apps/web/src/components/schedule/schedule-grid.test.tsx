import { describe, expect, it } from 'vitest'
import { buildScheduleGridSegments, isBreakDropTargetTime } from '@/components/schedule/schedule-grid'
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

describe('ScheduleGrid helpers', () => {
  it('marks break start times as invalid drop targets', () => {
    expect(isBreakDropTargetTime('11:40')).toBe(true)
    expect(isBreakDropTargetTime('15:00')).toBe(true)
    expect(isBreakDropTargetTime('18:00')).toBe(true)

    expect(isBreakDropTargetTime('12:30')).toBe(false)
    expect(isBreakDropTargetTime('15:30')).toBe(false)
    expect(isBreakDropTargetTime('18:30')).toBe(false)
  })

  it('splits cross-break entries into non-break segments', () => {
    const segments = buildScheduleGridSegments([createCrossBreakEntry()])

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
})
