import { DayOfWeek, type ValidateScheduleChange } from '@/integrations/api/schedules'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import { TIME_SLOTS } from '@/lib/schedule-types'
import { getScheduleEntryIdentity, toMinutes } from '@/lib/schedule-placement'

const DAY_TO_API_ENUM: Record<string, DayOfWeek> = {
  Monday: DayOfWeek.MONDAY,
  Tuesday: DayOfWeek.TUESDAY,
  Wednesday: DayOfWeek.WEDNESDAY,
  Thursday: DayOfWeek.THURSDAY,
  Friday: DayOfWeek.FRIDAY,
  Saturday: DayOfWeek.SATURDAY,
}

function startTimeToSlot(startTime: string): number {
  const slot = TIME_SLOTS.find((it) => it.start === startTime)
  return slot ? TIME_SLOTS.indexOf(slot) + 1 : 1
}

function computeDurationSlots(entry: ScheduleEntry): number {
  return Math.max(
    1,
    Math.round((toMinutes(entry.timeSlot.endTime) - toMinutes(entry.timeSlot.startTime)) / 50),
  )
}

/**
 * Builds the minimal worker validation payload by diffing draft schedule edits
 * against the saved baseline and translating UI day/time values to API fields.
 */
export function buildValidateScheduleChanges(
  baseSchedule: ScheduleData,
  currentSchedule: ScheduleData,
  roomCodeToIdMap: Map<string, string>,
): ValidateScheduleChange[] {
  const changes: ValidateScheduleChange[] = []
  const baseById = new Map(baseSchedule.schedule.map((entry) => [getScheduleEntryIdentity(entry), entry]))
  const currentById = new Map(currentSchedule.schedule.map((entry) => [getScheduleEntryIdentity(entry), entry]))

  for (const [id, baseEntry] of baseById.entries()) {
    const currentEntry = currentById.get(id)

    if (!currentEntry) {
      if (baseEntry._meta?.scheduleId) {
        changes.push({ action: 'delete', scheduleId: baseEntry._meta.scheduleId })
      }
      continue
    }

    const nextDay = DAY_TO_API_ENUM[currentEntry.timeSlot.day]
    const nextStartSlot = startTimeToSlot(currentEntry.timeSlot.startTime)
    const nextDuration = computeDurationSlots(currentEntry)
    const nextRoomId = roomCodeToIdMap.get(currentEntry.room) ?? currentEntry._meta?.roomId

    const baseDay = DAY_TO_API_ENUM[baseEntry.timeSlot.day]
    const baseStartSlot = startTimeToSlot(baseEntry.timeSlot.startTime)
    const baseDuration = computeDurationSlots(baseEntry)
    const baseRoomId = baseEntry._meta?.roomId

    const data: ValidateScheduleChange['data'] = {}
    if (nextDay && nextDay !== baseDay) data.day = nextDay
    if (nextStartSlot !== baseStartSlot) data.startSlot = nextStartSlot
    if (nextDuration !== baseDuration) data.duration = nextDuration
    if (nextRoomId && nextRoomId !== baseRoomId) data.roomId = nextRoomId

    if (Object.keys(data).length > 0 && baseEntry._meta?.scheduleId) {
      changes.push({
        action: 'update',
        scheduleId: baseEntry._meta.scheduleId,
        data,
      })
    }
  }

  for (const [id, currentEntry] of currentById.entries()) {
    if (baseById.has(id) || currentEntry._meta?.scheduleId) continue;

    const day = DAY_TO_API_ENUM[currentEntry.timeSlot.day]
    const roomId = roomCodeToIdMap.get(currentEntry.room) ?? currentEntry._meta?.roomId
    const courseId = currentEntry._meta?.courseId
    const lecturerId = currentEntry._meta?.lecturerId

    if (!day || !roomId || !courseId || !lecturerId) continue;

    changes.push({
      action: 'create',
      data: {
        courseId,
        lecturerId,
        roomId,
        day,
        startSlot: startTimeToSlot(currentEntry.timeSlot.startTime),
        duration: computeDurationSlots(currentEntry),
        repairIssueId: currentEntry._meta?.repairIssueId,
      },
    })
  }

  return changes
}
