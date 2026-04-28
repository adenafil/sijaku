import { TIME_SLOTS } from '@/lib/schedule-types'
import type { ScheduleEntry } from '@/lib/schedule-types'
import {
  isBreakStartTime,
  isTimeInsideBreak,
  splitEntryIntoNonBreakSegments,
} from '@/lib/break-times'
import type { ScheduleSimpleSegment } from './schedule-simple.types'
import { getEntryIdentity } from './schedule-simple-selectors'

const SEGMENT_ID_SEPARATOR = '::segment::'

export function isBreakDropTargetTime(startTime: string): boolean {
  return isBreakStartTime(startTime) || isTimeInsideBreak(startTime)
}

/**
 * Splits schedule cards around campus break windows so drag targets and visual
 * segments match the timetable constraints.
 */
export function buildScheduleSimpleSegments(entries: ScheduleEntry[]): ScheduleSimpleSegment[] {
  return entries.flatMap((entry) => {
    const entryIdentity = getEntryIdentity(entry)
    const segments = splitEntryIntoNonBreakSegments(entry, TIME_SLOTS)
    return segments.map((segment, index) => ({
      segmentId: `${entryIdentity}${SEGMENT_ID_SEPARATOR}${segment.startTime}-${segment.endTime}`,
      entryIdentity,
      sourceEntry: entry,
      day: entry.timeSlot.day,
      startTime: segment.startTime,
      endTime: segment.endTime,
      segmentIndex: index,
      segmentCount: segments.length,
      isContinuation: index > 0,
    }))
  })
}
