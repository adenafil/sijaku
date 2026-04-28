import {
  ActivityType,
  AlgorithmType,
  DayOfWeek,
  RoomType,
  SemesterType,
} from '@sijaku/database';

export type ActivityEntityType =
  | 'course'
  | 'lecturer'
  | 'room'
  | 'schedule'
  | 'optimization'
  | 'settings'
  | 'auth'
  | 'error';

export interface ActivityMetadataShape {
  entityType: ActivityEntityType;
  entityId?: string;
  entityLabel?: string;
  action: string;
  actorName?: string | null;
  details?: Record<string, unknown>;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  [key: string]: unknown;
}

export function dayToReadable(day?: DayOfWeek | string | null) {
  const dayMap: Record<string, string> = {
    MONDAY: 'Senin',
    TUESDAY: 'Selasa',
    WEDNESDAY: 'Rabu',
    THURSDAY: 'Kamis',
    FRIDAY: 'Jumat',
    SATURDAY: 'Sabtu',
    SUNDAY: 'Minggu',
  };

  if (!day) return '-';
  return dayMap[day] ?? String(day);
}

export function semesterToReadable(semesterType?: SemesterType | string | null) {
  if (semesterType === SemesterType.GANJIL || semesterType === 'GANJIL') {
    return 'Ganjil';
  }

  if (semesterType === SemesterType.GENAP || semesterType === 'GENAP') {
    return 'Genap';
  }

  return '-';
}

export function algorithmToReadable(algorithm?: AlgorithmType | string | null) {
  return algorithm ? String(algorithm).toUpperCase() : '-';
}

export function roomTypeToReadable(type?: RoomType | string | null) {
  if (type === RoomType.LAB_MULTIMEDIA || type === 'LAB_MULTIMEDIA') {
    return 'Lab Multimedia';
  }

  if (type === RoomType.THEORY || type === 'THEORY') {
    return 'Theory';
  }

  return type ? String(type) : '-';
}

export function scheduleTimeRange(startSlot?: number | null, duration?: number | null) {
  if (!startSlot || !duration) {
    return '-';
  }

  const slotRanges = [
    { start: '07:30', end: '08:20' },
    { start: '08:20', end: '09:10' },
    { start: '09:10', end: '10:00' },
    { start: '10:00', end: '10:50' },
    { start: '10:50', end: '11:40' },
    { start: '11:40', end: '12:30' },
    { start: '12:30', end: '13:20' },
    { start: '13:20', end: '14:10' },
    { start: '14:10', end: '15:00' },
    { start: '15:00', end: '15:30' },
    { start: '15:30', end: '16:20' },
    { start: '16:20', end: '17:10' },
    { start: '17:10', end: '18:00' },
    { start: '18:00', end: '18:30' },
    { start: '18:30', end: '19:20' },
    { start: '19:20', end: '20:10' },
    { start: '20:10', end: '21:00' },
  ] as const;

  const start = slotRanges[startSlot - 1]?.start ?? `Slot ${startSlot}`;
  const end = slotRanges[startSlot + duration - 2]?.end ?? `Slot ${startSlot + duration - 1}`;
  return `${start}-${end}`;
}

export function pickChangedFields<T extends Record<string, unknown>>(
  before: T,
  after: T,
  keys: Array<keyof T>,
) {
  const changedBefore: Record<string, unknown> = {};
  const changedAfter: Record<string, unknown> = {};

  for (const key of keys) {
    if (!isEqualValue(before[key], after[key])) {
      changedBefore[String(key)] = before[key];
      changedAfter[String(key)] = after[key];
    }
  }

  return {
    before: changedBefore,
    after: changedAfter,
  };
}

export function isEmptyObject(value?: Record<string, unknown>) {
  return !value || Object.keys(value).length === 0;
}

export function buildCourseLabel(course: {
  code?: string | null;
  name?: string | null;
  kelas?: string | null;
}) {
  return [course.code, course.name, course.kelas].filter(Boolean).join(' - ');
}

export function buildLecturerLabel(lecturer: {
  code?: string | null;
  name?: string | null;
}) {
  return [lecturer.code, lecturer.name].filter(Boolean).join(' - ');
}

export function buildRoomLabel(room: {
  code?: string | null;
  name?: string | null;
}) {
  return [room.code, room.name].filter(Boolean).join(' - ');
}

export function buildScheduleLabel(schedule: {
  courseLabel: string;
  roomLabel: string;
  day?: DayOfWeek | string | null;
  startSlot?: number | null;
  duration?: number | null;
}) {
  return `${schedule.courseLabel} in ${schedule.roomLabel} on ${dayToReadable(schedule.day)} ${scheduleTimeRange(schedule.startSlot, schedule.duration)}`;
}

export function activityTypeToEntityType(type: ActivityType): ActivityEntityType {
  if (type.startsWith('COURSE_')) return 'course';
  if (type.startsWith('LECTURER_')) return 'lecturer';
  if (type.startsWith('ROOM_')) return 'room';
  if (type.startsWith('SCHEDULE')) return 'schedule';
  if (type.startsWith('OPTIMIZATION_')) return 'optimization';
  if (type === ActivityType.SETTINGS_UPDATED) return 'settings';
  if (type === ActivityType.AUTH_LOGIN || type === ActivityType.AUTH_LOGOUT) {
    return 'auth';
  }
  if (type === ActivityType.SYSTEM_ERROR) return 'error';
  return 'error';
}

function isEqualValue(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}
