import {
  isBreakStartTime,
  isTimeInsideBreak,
} from '@/lib/break-times'
import { TIME_SLOTS, type ScheduleEntry } from '@/lib/schedule-types'

export type SchedulePlacementValidationCode =
  | 'ok'
  | 'break-time'
  | 'out-of-bounds'
  | 'room-conflict'

export interface SchedulePlacementValidationResult {
  valid: boolean
  code: SchedulePlacementValidationCode
  message?: string
}

interface ValidateSchedulePlacementParams {
  schedule: ScheduleEntry[]
  candidate: Pick<ScheduleEntry, 'room' | 'timeSlot'>
  ignoredIdentities?: Set<string>
}

export function getScheduleEntryIdentity(entry: ScheduleEntry): string {
  return (
    entry._meta?.scheduleId ??
    `${entry.classId}-${entry.class}-${entry.timeSlot.day}-${entry.timeSlot.startTime}-${entry.room}`
  )
}

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function hasTimeOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(endA) > toMinutes(startB)
}

export function validateSchedulePlacement({
  schedule,
  candidate,
  ignoredIdentities = new Set<string>(),
}: ValidateSchedulePlacementParams): SchedulePlacementValidationResult {
  const dayStart = TIME_SLOTS[0]?.start ?? '07:30'
  const dayEnd = TIME_SLOTS[TIME_SLOTS.length - 1]?.end ?? '21:00'
  const { day, startTime, endTime } = candidate.timeSlot

  if (isBreakStartTime(startTime) || isTimeInsideBreak(startTime)) {
    return {
      valid: false,
      code: 'break-time',
      message: 'Jam mulai tidak boleh berada pada slot istirahat.',
    }
  }

  if (
    toMinutes(startTime) < toMinutes(dayStart) ||
    toMinutes(endTime) > toMinutes(dayEnd) ||
    toMinutes(endTime) <= toMinutes(startTime)
  ) {
    return {
      valid: false,
      code: 'out-of-bounds',
      message: 'Durasi kelas melewati batas waktu jadwal harian. Pilih jam mulai yang lebih awal.',
    }
  }

  for (const entry of schedule) {
    const identity = getScheduleEntryIdentity(entry)
    if (ignoredIdentities.has(identity)) continue
    if (entry.timeSlot.day !== day || entry.room !== candidate.room) continue

    if (hasTimeOverlap(startTime, endTime, entry.timeSlot.startTime, entry.timeSlot.endTime)) {
      return {
        valid: false,
        code: 'room-conflict',
        message: 'Slot ruangan ini sudah dipakai pada hari dan jam yang dipilih. Pilih hari, jam, atau ruangan lain.',
      }
    }
  }

  return {
    valid: true,
    code: 'ok',
  }
}
