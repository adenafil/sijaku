import { describe, expect, it } from 'vitest'
import { calculateEndTimeWithBreaks } from '@/lib/break-times'
import { getEditableStartTimeSlots } from '@/components/schedule/schedule-edit-sheet'

describe('ScheduleEditSheet helpers', () => {
  it('excludes break-start options from start-time dropdown source', () => {
    const startSlots = getEditableStartTimeSlots().map((slot) => slot.start)

    expect(startSlots).not.toContain('11:40')
    expect(startSlots).not.toContain('15:00')
    expect(startSlots).not.toContain('18:00')

    expect(startSlots).toContain('12:30')
    expect(startSlots).toContain('15:30')
    expect(startSlots).toContain('18:30')
  })

  it('computes end time using effective SKS plus break skip', () => {
    expect(calculateEndTimeWithBreaks('10:00', 3).endTime).toBe('13:20')
  })
})
