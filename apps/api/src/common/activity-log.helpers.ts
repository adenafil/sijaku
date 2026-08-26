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
  | 'programStudi'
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

/**
 * Converts a stored day code into a human-readable Indonesian label.
 *
 * Returns `-` when the input is empty so activity log output stays consistent
 * even when a schedule has incomplete data.
 *
 * @example
 * dayToReadable('MONDAY'); // 'Senin'
 * dayToReadable(null); // '-'
 */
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

/**
 * Converts a semester enum/code into a readable label.
 *
 * @example
 * semesterToReadable('GANJIL'); // 'Ganjil'
 * semesterToReadable('GENAP'); // 'Genap'
 * semesterToReadable(undefined); // '-'
 */
export function semesterToReadable(
  semesterType?: SemesterType | string | null,
) {
  if (semesterType === SemesterType.GANJIL || semesterType === 'GANJIL') {
    return 'Ganjil';
  }

  if (semesterType === SemesterType.GENAP || semesterType === 'GENAP') {
    return 'Genap';
  }

  return '-';
}

/**
 * Formats the algorithm identifier for display.
 *
 * @example
 * algorithmToReadable('HYBRID'); // 'Hybrid (SA + TS)'
 * algorithmToReadable(null); // '-'
 */
export function algorithmToReadable(algorithm?: AlgorithmType | string | null) {
  switch (algorithm) {
    case AlgorithmType.SA:
    case 'SIMULATED_ANNEALING':
      return 'SA Only';
    case AlgorithmType.TS:
    case 'TABU_SEARCH':
      return 'Tabu Search';
    case AlgorithmType.HYBRID:
      return 'Hybrid (SA + TS)';
    default:
      return algorithm ? String(algorithm).toUpperCase() : '-';
  }
}

/**
 * Converts a room type enum/code into a readable label.
 *
 * @example
 * roomTypeToReadable('LAB_MULTIMEDIA'); // 'Lab Multimedia'
 * roomTypeToReadable('THEORY'); // 'Theory'
 * roomTypeToReadable(undefined); // '-'
 */
export function roomTypeToReadable(type?: RoomType | string | null) {
  if (type === RoomType.LAB_MULTIMEDIA || type === 'LAB_MULTIMEDIA') {
    return 'Lab Multimedia';
  }

  if (type === RoomType.THEORY || type === 'THEORY') {
    return 'Theory';
  }

  return type ? String(type) : '-';
}

/**
 * Builds a time range string from a schedule slot index and duration.
 *
 * `startSlot` is 1-based. For example, slot `1` starts at `07:30`. The
 * resulting end time is calculated from the duration.
 *
 * @example
 * scheduleTimeRange(1, 2); // '07:30-09:10'
 * scheduleTimeRange(10, 1); // '15:00-15:30'
 * scheduleTimeRange(undefined, 2); // '-'
 */
export function scheduleTimeRange(
  startSlot?: number | null,
  duration?: number | null,
) {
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
  const end =
    slotRanges[startSlot + duration - 2]?.end ??
    `Slot ${startSlot + duration - 1}`;
  return `${start}-${end}`;
}

/**
 * Picks only the fields whose values changed between two objects.
 *
 * This is useful for activity logs. You pass the old object, the new object,
 * and the list of fields that should be checked. The function returns two new
 * objects:
 * - `before`: old values for changed fields
 * - `after`: new values for changed fields
 *
 * The values are accessed dynamically with `before[key]` and `after[key]`,
 * which means each field can hold any value type supported by `T`:
 * string, number, boolean, array, object, or `null`.
 *
 * @typeParam T - The object shape being compared.
 *
 * @example
 * const before = { name: 'Budi', age: 20, profile: { city: 'Jakarta' } };
 * const after = { name: 'Budi', age: 21, profile: { city: 'Bandung' } };
 *
 * pickChangedFields(before, after, ['name', 'age', 'profile']);
 * // {
 * //   before: { age: 20, profile: { city: 'Jakarta' } },
 * //   after: { age: 21, profile: { city: 'Bandung' } },
 * // }
 */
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

/**
 * Checks whether an object is missing or has no own keys.
 *
 * @example
 * isEmptyObject({}); // true
 * isEmptyObject({ name: 'Budi' }); // false
 * isEmptyObject(undefined); // true
 */
export function isEmptyObject(value?: Record<string, unknown>) {
  return !value || Object.keys(value).length === 0;
}

/**
 * Builds a course label by joining only the non-empty parts.
 *
 * `filter(Boolean)` removes empty values first, so the final label does not
 * contain separators like `' - '` with blank sections.
 *
 * @example
 * buildCourseLabel({ code: 'IF101', name: 'Algoritma', kelas: 'A' });
 * // 'IF101 - Algoritma - A'
 *
 * buildCourseLabel({ code: 'IF101', name: null, kelas: 'A' });
 * // 'IF101 - A'
 */
export function buildCourseLabel(course: {
  code?: string | null;
  name?: string | null;
  kelas?: string | null;
}) {
  return [course.code, course.name, course.kelas].filter(Boolean).join(' - ');
}

/**
 * Builds a lecturer label by joining only the non-empty parts.
 *
 * @example
 * buildLecturerLabel({ code: 'L001', name: 'Dr. Sinta' }); // 'L001 - Dr. Sinta'
 * buildLecturerLabel({ code: null, name: 'Dr. Sinta' }); // 'Dr. Sinta'
 */
export function buildLecturerLabel(lecturer: {
  code?: string | null;
  name?: string | null;
}) {
  return [lecturer.code, lecturer.name].filter(Boolean).join(' - ');
}

/**
 * Builds a room label by joining only the non-empty parts.
 *
 * @example
 * buildRoomLabel({ code: 'LAB-1', name: 'Lab Multimedia' }); // 'LAB-1 - Lab Multimedia'
 * buildRoomLabel({ code: 'LAB-1', name: null }); // 'LAB-1'
 */
export function buildRoomLabel(room: {
  code?: string | null;
  name?: string | null;
}) {
  return [room.code, room.name].filter(Boolean).join(' - ');
}

/**
 * Builds a readable schedule label for activity log display.
 *
 * @example
 * buildScheduleLabel({
 *   courseLabel: 'IF101 - Algoritma - A',
 *   roomLabel: 'LAB-1 - Lab Multimedia',
 *   day: 'MONDAY',
 *   startSlot: 1,
 *   duration: 2,
 * });
 * // 'IF101 - Algoritma - A in LAB-1 - Lab Multimedia on Senin 07:30-09:10'
 */
export function buildScheduleLabel(schedule: {
  courseLabel: string;
  roomLabel: string;
  day?: DayOfWeek | string | null;
  startSlot?: number | null;
  duration?: number | null;
}) {
  return `${schedule.courseLabel} in ${schedule.roomLabel} on ${dayToReadable(schedule.day)} ${scheduleTimeRange(schedule.startSlot, schedule.duration)}`;
}

/**
 * Maps a concrete activity type into a broader entity category used by the log.
 *
 * @example
 * activityTypeToEntityType(ActivityType.COURSE_CREATED); // 'course'
 * activityTypeToEntityType(ActivityType.AUTH_LOGIN); // 'auth'
 */
export function activityTypeToEntityType(
  type: ActivityType,
): ActivityEntityType {
  if (type.startsWith('COURSE_')) return 'course';
  if (type.startsWith('LECTURER_')) return 'lecturer';
  if (type.startsWith('ROOM_')) return 'room';
  if (type.startsWith('PROGRAM_STUDI_')) return 'programStudi';
  if (type.startsWith('SCHEDULE')) return 'schedule';
  if (type.startsWith('OPTIMIZATION_')) return 'optimization';
  if (type === ActivityType.SETTINGS_UPDATED) return 'settings';
  if (type === ActivityType.AUTH_LOGIN || type === ActivityType.AUTH_LOGOUT) {
    return 'auth';
  }
  if (type === ActivityType.SYSTEM_ERROR) return 'error';
  return 'error';
}

/**
 * Compares two values by serialized content instead of reference.
 *
 * This helper is used because some fields can be objects or arrays. For those
 * value types, `left === right` only checks whether both sides point to the
 * same reference in memory, not whether their contents are equal.
 *
 * Using `JSON.stringify` is a simple deep comparison for plain JSON-like data
 * such as strings, numbers, booleans, arrays, plain objects, and `null`.
 *
 * @example
 * isEqualValue('A', 'A'); // true
 * isEqualValue({ name: 'Budi' }, { name: 'Budi' }); // true
 * isEqualValue([1, 2], [1, 2]); // true
 * isEqualValue({ name: 'Budi' }, { name: 'Sinta' }); // false
 *
 * @remarks
 * This approach is intended for simple activity-log payloads. It is not a full
 * deep-equality solution for every JavaScript value type.
 */
function isEqualValue(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}
