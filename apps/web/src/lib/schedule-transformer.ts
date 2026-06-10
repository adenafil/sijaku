import type { Schedule } from '@/integrations/api/schedules/schedules.types'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import { getCanonicalProdiLabel, hasOverlapWithPrayerTime } from '@/lib/schedule-types'

/**
 * Maps Indonesian day names (from API timeSlot.day) to English day names
 * (used by the DAYS constant in schedule-types.ts).
 */
const DAY_ID_TO_EN: Record<string, string> = {
  Senin: 'Monday',
  Selasa: 'Tuesday',
  Rabu: 'Wednesday',
  Kamis: 'Thursday',
  Jumat: 'Friday',
  Sabtu: 'Saturday',
  Minggu: 'Sunday',
}

/**
 * Maps uppercase English day enums (from API day field) to English day names.
 * Fallback for when timeSlot is not available.
 */
const DAY_ENUM_TO_EN: Record<string, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
  SENIN: 'Monday',
  SELASA: 'Tuesday',
  RABU: 'Wednesday',
  KAMIS: 'Thursday',
  JUMAT: 'Friday',
  SABTU: 'Saturday',
}

function transformScheduleToEntry(schedule: Schedule): ScheduleEntry | null {
  const course = schedule.course
  if (!course) return null

  // Resolve day name to English
  let dayEn = 'Monday'
  if (schedule.timeSlot?.day) {
    dayEn = DAY_ID_TO_EN[schedule.timeSlot.day] ?? schedule.timeSlot.day
  } else if (schedule.day) {
    dayEn = DAY_ENUM_TO_EN[schedule.day] ?? 'Monday'
  }

  // Resolve time from timeSlot or top-level fields
  const startTime = schedule.timeSlot?.startTime ?? schedule.startTime ?? '07:30'
  const endTime = schedule.timeSlot?.endTime ?? schedule.endTime ?? '09:10'
  const period = schedule.timeSlot?.period ?? schedule.startSlot ?? 1

  // Extract lecturer codes from nested course.lecturers array
  const lecturers: string[] =
    course.lecturers?.map((l) => l.lecturer.code).filter(Boolean) ??
    (schedule.lecturer?.code ? [schedule.lecturer.code] : [])

  const prodiName = getCanonicalProdiLabel(resolveCourseProdiName(course))

  const prayerTimeAdded = hasOverlapWithPrayerTime(startTime, endTime) ? 1 : 0

  return {
    classId: course.code ?? schedule.courseCode ?? course.id,
    className: course.name,
    class: course.kelas,
    prodi: prodiName,
    lecturers: lecturers.length > 0 ? lecturers : (schedule.lecturerCode ? [schedule.lecturerCode] : []),
    room: schedule.room?.code ?? schedule.roomCode ?? schedule.room?.name ?? '',
    timeSlot: {
      period,
      day: dayEn,
      startTime,
      endTime,
    },
    sks: course.sks,
    needsLab: course.shouldOnTheLab ?? false,
    participants: course.peserta ?? 0,
    classType: (course.classType?.toLowerCase() === 'sore' ? 'sore' : 'pagi') as 'pagi' | 'sore',
    prayerTimeAdded,
    isOverflowToLab: false,
    _meta: {
      scheduleId: schedule.id,
      courseId: schedule.courseId,
      lecturerId: schedule.lecturerId,
      roomId: schedule.roomId,
      optimizationId: schedule.optimizationId,
    },
  }
}

function resolveCourseProdiName(course: NonNullable<Schedule['course']>): string {
  return (
    course.prodi?.name
    ?? course.programStudi?.name
    ?? course.programStudis?.[0]?.name
    ?? course.courseClasses?.find((courseClass) => courseClass.prodi?.name)?.prodi?.name
    ?? ''
  )
}

/**
 * Transforms an array of API Schedule objects into the ScheduleData format
 * expected by ScheduleSimple and ScheduleGrid components.
 */
export function transformSchedulesToScheduleData(schedules: Schedule[]): ScheduleData {
  const entries: ScheduleEntry[] = []

  for (const schedule of schedules) {
    const entry = transformScheduleToEntry(schedule)
    if (entry) {
      entries.push(entry)
    }
  }

  return {
    fitness: 0,
    hardViolations: 0,
    softViolations: 0,
    iterations: 0,
    schedule: entries,
  }
}
