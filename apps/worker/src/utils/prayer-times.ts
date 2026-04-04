/**
 * Prayer time constants
 * Times are in minutes from midnight for easier calculation
 */

import type { PrayerTime } from "../types/index.js";

export const ACTIVE_BREAK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export const PRAYER_TIMES = {
  DZUHUR: { start: 11 * 60 + 40, end: 12 * 60 + 30, duration: 50 } as PrayerTime, // 11:40-12:30
  ASHAR: { start: 15 * 60, end: 15 * 60 + 30, duration: 30 } as PrayerTime, // 15:00-15:30
  MAGHRIB: { start: 18 * 60, end: 18 * 60 + 30, duration: 30 } as PrayerTime, // 18:00-18:30
} as const;

export const BREAK_WINDOWS: readonly PrayerTime[] = [
  PRAYER_TIMES.DZUHUR,
  PRAYER_TIMES.ASHAR,
  PRAYER_TIMES.MAGHRIB,
] as const;

const ACTIVE_BREAK_DAY_SET = new Set<string>(ACTIVE_BREAK_DAYS);

/**
 * Get active break windows for the given day.
 */
export function getBreakWindowsForDay(day: string): readonly PrayerTime[] {
  if (!ACTIVE_BREAK_DAY_SET.has(day)) {
    return [];
  }
  return BREAK_WINDOWS;
}

/**
 * Returns true if minute is inside a break window.
 * Uses [start, end) by default (start inclusive, end exclusive).
 */
export function isTimeInsideBreakWindow(
  minutes: number,
  day: string,
  includeStart: boolean = true
): boolean {
  const windows = getBreakWindowsForDay(day);
  return windows.some((window) => {
    if (includeStart) {
      return minutes >= window.start && minutes < window.end;
    }
    return minutes > window.start && minutes < window.end;
  });
}

/**
 * Find break windows that overlap with range [start, end).
 */
export function findOverlappingBreaks(
  startMinutes: number,
  endMinutes: number,
  day: string
): PrayerTime[] {
  const windows = getBreakWindowsForDay(day);
  return windows.filter(
    (window) => startMinutes < window.end && endMinutes > window.start
  );
}
