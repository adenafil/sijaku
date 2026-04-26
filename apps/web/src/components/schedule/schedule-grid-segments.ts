import {
  isBreakStartTime,
  isTimeInsideBreak,
  splitEntryIntoNonBreakSegments,
} from '@/lib/break-times'
import type { ScheduleEntry } from '@/lib/schedule-types'
import { TIME_SLOTS } from '@/lib/schedule-types'
import { getScheduleEntryIdentity } from '@/lib/schedule-placement'

export interface ScheduleGridSegment {
  segmentId: string
  entryIdentity: string
  sourceEntry: ScheduleEntry
  room: string
  day: string
  startTime: string
  endTime: string
  segmentIndex: number
  segmentCount: number
  isContinuation: boolean
}

export const SCHEDULE_GRID_SEGMENT_ID_SEPARATOR = '::segment::'

export function isBreakDropTargetTime(startTime: string): boolean {
  return isBreakStartTime(startTime) || isTimeInsideBreak(startTime)
}

export function getEntryIdentityFromDragId(dragId: string): string {
  const [entryIdentity] = dragId.split(SCHEDULE_GRID_SEGMENT_ID_SEPARATOR)
  return entryIdentity
}

/**
 * Splits schedule entries into non-break visual segments for the grid renderer.
 * One academic session may render as multiple cells when it crosses a break.
 */
export function buildScheduleGridSegments(dayEntries: ScheduleEntry[]): ScheduleGridSegment[] {
  return dayEntries.flatMap((entry) => {
    const entryIdentity = getScheduleEntryIdentity(entry)
    const segments = splitEntryIntoNonBreakSegments(entry, TIME_SLOTS)
    return segments.map((segment, index) => ({
      segmentId: `${entryIdentity}${SCHEDULE_GRID_SEGMENT_ID_SEPARATOR}${segment.startTime}-${segment.endTime}`,
      entryIdentity,
      sourceEntry: entry,
      room: entry.room,
      day: entry.timeSlot.day,
      startTime: segment.startTime,
      endTime: segment.endTime,
      segmentIndex: index,
      segmentCount: segments.length,
      isContinuation: index > 0,
    }))
  })
}
