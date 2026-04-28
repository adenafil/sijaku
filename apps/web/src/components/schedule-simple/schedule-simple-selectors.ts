import { DAYS } from '@/lib/schedule-types'
import type { ScheduleEntry } from '@/lib/schedule-types'
import type { ScheduleViewBasis } from './schedule-simple.types'

export const fullDayLabels: Record<string, string> = {
  Monday: 'Senin',
  Tuesday: 'Selasa',
  Wednesday: 'Rabu',
  Thursday: 'Kamis',
  Friday: 'Jumat',
  Saturday: 'Sabtu',
}

export const BASIS_LABELS: Record<ScheduleViewBasis, string> = {
  class: 'Class',
  lecturer: 'Lecturer',
  room: 'Room',
}

export function getEntryIdentity(entry: ScheduleEntry): string {
  return (
    entry._meta?.scheduleId ??
    `${entry.classId}-${entry.class}-${entry.timeSlot.day}-${entry.timeSlot.startTime}-${entry.room}`
  )
}

export function getOrderedFindMatches(entries: ScheduleEntry[]): ScheduleEntry[] {
  const dayOrder = new Map<string, number>(DAYS.map((day, index) => [day, index]))

  return [...entries].sort((left, right) => {
    const byDay =
      (dayOrder.get(left.timeSlot.day) ?? Number.MAX_SAFE_INTEGER) -
      (dayOrder.get(right.timeSlot.day) ?? Number.MAX_SAFE_INTEGER)
    if (byDay !== 0) return byDay

    const byStartTime = left.timeSlot.startTime.localeCompare(right.timeSlot.startTime)
    if (byStartTime !== 0) return byStartTime

    const byRoom = left.room.localeCompare(right.room)
    if (byRoom !== 0) return byRoom

    const byClassId = left.classId.localeCompare(right.classId)
    if (byClassId !== 0) return byClassId

    const byClassName = left.className.localeCompare(right.className)
    if (byClassName !== 0) return byClassName

    return getEntryIdentity(left).localeCompare(getEntryIdentity(right))
  })
}

export function getNextFindIndex(currentIndex: number, totalMatches: number): number {
  if (totalMatches <= 0) return 0
  return (currentIndex + 1) % totalMatches
}

export function extractUniqueClasses(schedule: ScheduleEntry[]): string[] {
  const classSet = new Set<string>()

  schedule.forEach((entry) => {
    const classes = entry.class.split(',').map((item) => item.trim())
    classes.forEach((cls) => {
      if (cls) classSet.add(cls)
    })
  })

  return Array.from(classSet).sort()
}

export function extractUniqueLecturers(schedule: ScheduleEntry[]): string[] {
  const lecturerSet = new Set<string>()

  schedule.forEach((entry) => {
    entry.lecturers
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((lecturer) => lecturerSet.add(lecturer))
  })

  return Array.from(lecturerSet).sort()
}

export function extractUniqueRooms(schedule: ScheduleEntry[]): string[] {
  return Array.from(
    new Set(
      schedule
        .map((entry) => entry.room.trim())
        .filter(Boolean),
    ),
  ).sort()
}

/**
 * Keeps selector filtering aligned with the active schedule basis while handling
 * comma-separated class labels from imported timetable data.
 */
export function filterScheduleByBasis(
  schedule: ScheduleEntry[],
  basis: ScheduleViewBasis,
  selectedValue: string,
): ScheduleEntry[] {
  if (!selectedValue) return []

  if (basis === 'lecturer') {
    return schedule.filter((entry) => entry.lecturers.includes(selectedValue))
  }

  if (basis === 'room') {
    return schedule.filter((entry) => entry.room === selectedValue)
  }

  return schedule.filter((entry) => {
    const classes = entry.class.split(',').map((item) => item.trim())
    return classes.includes(selectedValue)
  })
}
