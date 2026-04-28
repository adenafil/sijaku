import type { ScheduleData } from '@/lib/schedule-types'
import { getScheduleEntryIdentity } from '@/lib/schedule-placement'

export function getScheduleDataPlacementSignature(data?: ScheduleData): string {
  if (!data) return 'none'

  return data.schedule
    .map((entry) =>
      [
        getScheduleEntryIdentity(entry),
        entry._meta?.scheduleId ?? '',
        entry._meta?.roomId ?? '',
        entry.room,
        entry.timeSlot.day,
        entry.timeSlot.startTime,
        entry.timeSlot.endTime,
      ].join('|'),
    )
    .sort()
    .join('::')
}

export function shouldApplyIncomingScheduleData(options: {
  incomingSignature: string
  lastAppliedSignature: string | null
  hasPendingChanges: boolean
  isSaving: boolean
}): boolean {
  if (options.incomingSignature === 'none') return false
  if (options.incomingSignature === options.lastAppliedSignature) return false
  if (options.hasPendingChanges) return false
  if (options.isSaving) return false
  return true
}
