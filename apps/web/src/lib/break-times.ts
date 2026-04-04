import type { ScheduleEntry } from '@/lib/schedule-types'

export interface BreakWindow {
  start: string
  end: string
}

export interface SlotRange {
  start: string
  end: string
}

export interface TimeSegment {
  startTime: string
  endTime: string
}

export const BREAK_WINDOWS: BreakWindow[] = [
  { start: '11:40', end: '12:30' },
  { start: '15:00', end: '15:30' },
  { start: '18:00', end: '18:30' },
]

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function toTime(minutes: number): string {
  const normalized = Math.max(0, minutes)
  const hours = Math.floor(normalized / 60)
  const mins = normalized % 60
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`
}

const BREAK_WINDOWS_MINUTES = BREAK_WINDOWS
  .map((window) => ({
    start: toMinutes(window.start),
    end: toMinutes(window.end),
  }))
  .sort((a, b) => a.start - b.start)

export function isBreakStartTime(time: string): boolean {
  return BREAK_WINDOWS.some((window) => window.start === time)
}

export function isTimeInsideBreak(time: string): boolean {
  const minute = toMinutes(time)
  return BREAK_WINDOWS_MINUTES.some((window) => minute >= window.start && minute < window.end)
}

export function isBreakRange(start: string, end: string): boolean {
  const startMinute = toMinutes(start)
  const endMinute = toMinutes(end)
  return BREAK_WINDOWS_MINUTES.some((window) => startMinute < window.end && endMinute > window.start)
}

export function calculateEndTimeWithBreaks(startTime: string, sks: number): {
  endTime: string
  breakMinutesAdded: number
} {
  let remainingTeaching = Math.max(0, Math.round(sks)) * 50
  let currentMinute = toMinutes(startTime)
  let breakMinutesAdded = 0

  if (remainingTeaching === 0) {
    return {
      endTime: startTime,
      breakMinutesAdded,
    }
  }

  while (remainingTeaching > 0) {
    const activeBreak = BREAK_WINDOWS_MINUTES.find(
      (window) => currentMinute >= window.start && currentMinute < window.end,
    )

    if (activeBreak) {
      breakMinutesAdded += activeBreak.end - currentMinute
      currentMinute = activeBreak.end
      continue
    }

    const nextBreak = BREAK_WINDOWS_MINUTES.find((window) => window.start > currentMinute)
    if (!nextBreak) {
      currentMinute += remainingTeaching
      remainingTeaching = 0
      break
    }

    const teachUntil = Math.min(nextBreak.start, currentMinute + remainingTeaching)
    const taughtMinutes = Math.max(0, teachUntil - currentMinute)
    currentMinute = teachUntil
    remainingTeaching -= taughtMinutes

    if (remainingTeaching > 0 && currentMinute === nextBreak.start) {
      breakMinutesAdded += nextBreak.end - nextBreak.start
      currentMinute = nextBreak.end
    }
  }

  return {
    endTime: toTime(currentMinute),
    breakMinutesAdded,
  }
}

export function splitEntryIntoNonBreakSegments(
  entry: Pick<ScheduleEntry, 'timeSlot'>,
  timeSlots: SlotRange[],
): TimeSegment[] {
  const startMinute = toMinutes(entry.timeSlot.startTime)
  const endMinute = toMinutes(entry.timeSlot.endTime)
  if (endMinute <= startMinute) return []

  const occupiedNonBreakIndexes = timeSlots
    .map((slot, index) => ({
      index,
      slot,
      slotStart: toMinutes(slot.start),
      slotEnd: toMinutes(slot.end),
    }))
    .filter(({ slot, slotStart, slotEnd }) => {
      if (isBreakRange(slot.start, slot.end)) return false
      return startMinute < slotEnd && endMinute > slotStart
    })
    .map(({ index }) => index)

  if (occupiedNonBreakIndexes.length === 0) return []

  const segments: TimeSegment[] = []
  let segmentStartIndex = occupiedNonBreakIndexes[0]!
  let segmentEndIndex = occupiedNonBreakIndexes[0]!

  for (let i = 1; i < occupiedNonBreakIndexes.length; i++) {
    const currentIndex = occupiedNonBreakIndexes[i]!
    if (currentIndex === segmentEndIndex + 1) {
      segmentEndIndex = currentIndex
      continue
    }

    segments.push({
      startTime: timeSlots[segmentStartIndex]!.start,
      endTime: timeSlots[segmentEndIndex]!.end,
    })

    segmentStartIndex = currentIndex
    segmentEndIndex = currentIndex
  }

  segments.push({
    startTime: timeSlots[segmentStartIndex]!.start,
    endTime: timeSlots[segmentEndIndex]!.end,
  })

  return segments
}
