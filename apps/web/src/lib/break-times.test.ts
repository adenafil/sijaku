import { describe, expect, it } from 'vitest'
import { TIME_SLOTS } from '@/lib/schedule-types'
import type { ScheduleEntry } from '@/lib/schedule-types'
import {
  calculateEndTimeWithBreaks,
  isBreakStartTime,
  splitEntryIntoNonBreakSegments,
} from '@/lib/break-times'

describe('break-times utils', () => {
  it('detects break start boundaries', () => {
    expect(isBreakStartTime('11:40')).toBe(true)
    expect(isBreakStartTime('15:00')).toBe(true)
    expect(isBreakStartTime('18:00')).toBe(true)

    expect(isBreakStartTime('12:30')).toBe(false)
    expect(isBreakStartTime('15:30')).toBe(false)
    expect(isBreakStartTime('18:30')).toBe(false)
  })

  it('calculates end time with skipped break minutes', () => {
    expect(calculateEndTimeWithBreaks('10:00', 3)).toEqual({
      endTime: '13:20',
      breakMinutesAdded: 50,
    })

    expect(calculateEndTimeWithBreaks('10:50', 2)).toEqual({
      endTime: '13:20',
      breakMinutesAdded: 50,
    })
  })

  it('handles classes crossing more than one break window', () => {
    expect(calculateEndTimeWithBreaks('14:10', 5)).toEqual({
      endTime: '19:20',
      breakMinutesAdded: 60,
    })
  })

  it('splits cross-break entries into contiguous non-break segments', () => {
    const segments = splitEntryIntoNonBreakSegments(
      {
        timeSlot: {
          startTime: '10:50',
          endTime: '13:20',
        },
      } as Pick<ScheduleEntry, 'timeSlot'>,
      TIME_SLOTS,
    )

    expect(segments).toEqual([
      { startTime: '10:50', endTime: '11:40' },
      { startTime: '12:30', endTime: '13:20' },
    ])
  })
})
