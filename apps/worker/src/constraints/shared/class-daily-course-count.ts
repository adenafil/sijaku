import type { ScheduleEntry } from '../../types/index.js';

export type ClassDayCourseCountMap = Map<string, Map<string, number>>;

export function normalizeClassEntryForDailyCount(classValue: string | string[]): string {
  const normalized = Array.isArray(classValue)
    ? classValue
    : classValue.split(',').map((part) => part.trim()).filter(Boolean);

  const compact = normalized
    .map((part) => part.trim())
    .filter(Boolean);

  if (compact.length === 0) {
    return 'UNKNOWN_CLASS';
  }

  return compact.join(',');
}

export function countCoursesByClassDay(schedule: ScheduleEntry[]): ClassDayCourseCountMap {
  const counts: ClassDayCourseCountMap = new Map();

  for (const entry of schedule) {
    const normalizedClass = normalizeClassEntryForDailyCount(entry.class);
    const day = entry.timeSlot.day;

    if (!counts.has(normalizedClass)) {
      counts.set(normalizedClass, new Map());
    }

    const dayMap = counts.get(normalizedClass)!;
    dayMap.set(day, (dayMap.get(day) ?? 0) + 1);
  }

  return counts;
}

