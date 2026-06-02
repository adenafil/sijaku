/**
 * Time calculation utilities - with caching for performance
 */

import { getBreakWindowsForDay, isTimeInsideBreakWindow } from "./prayer-times.js";
import { TimeCache, EndTimeCache, PrayerOverlapCache } from "./cache.js";

/**
 * Convert a time string in `HH:MM` format to minutes from midnight.
 *
 * Usage:
 * Use this helper when timetable logic needs numeric time values for sorting,
 * overlap checks, duration math, or boundary comparison. This function uses
 * the shared `TimeCache`, so repeated conversions of the same time string are
 * returned from cache.
 *
 * @param time Time string in `HH:MM` format.
 * @returns Total minutes from midnight.
 *
 * @example
 * timeToMinutes('08:00');
 * // => 480
 *
 * @example
 * timeToMinutes('13:20');
 * // => 800
 */
export function timeToMinutes(time: string): number {
  return TimeCache.getMinutes(time);
}

/**
 * Convert total minutes from midnight into a time string in `HH:MM` format.
 *
 * Usage:
 * Use this helper after timetable calculations produce minute-based values
 * and the result needs to be emitted in the repo's standard string format for
 * storage, display, or further scheduling logic. This function uses the shared
 * `TimeCache`, so repeated formatting of the same minute value is cached.
 *
 * @param minutes Total minutes from midnight.
 * @returns Time string in `HH:MM` format.
 *
 * @example
 * minutesToTime(480);
 * // => '08:00'
 *
 * @example
 * minutesToTime(800);
 * // => '13:20'
 */
export function minutesToTime(minutes: number): string {
  return TimeCache.getTimeString(minutes);
}

/**
 * Simulate the actual timing of a class session in minute space.
 *
 * Usage:
 * This internal helper is used by `calculateEndTime()` and
 * `getPrayerTimeOverlap()` to model how a class progresses across the day.
 * It consumes teaching time in blocks of `sks * 50` minutes, pauses whenever
 * the current time falls inside a prayer/break window for the given day, and
 * resumes after the break ends. Use this when timetable logic needs the real
 * finish time of a session rather than a static slot boundary.
 *
 * @param startMinutes Class start time expressed as minutes from midnight.
 * @param sks Credit units for the class. Each SKS contributes 50 teaching minutes.
 * @param day Day name used to resolve applicable prayer/break windows.
 * @returns The final end minute and total extra minutes added because of breaks.
 *
 * @example
 * simulateClassTiming(480, 2, 'Monday');
 * // => { endMinutes: 580, prayerTimeAdded: 0 }
 *
 * @example
 * simulateClassTiming(600, 3, 'Monday');
 * // => { endMinutes: 800, prayerTimeAdded: 50 }
 *
 * @example
 * simulateClassTiming(850, 5, 'Monday');
 * // => { endMinutes: 1160, prayerTimeAdded: 60 }
 */
function simulateClassTiming(startMinutes: number, sks: number, day: string): { endMinutes: number; prayerTimeAdded: number } {
  let currentMinutes = startMinutes;
  let remainingTeachingMinutes = sks * 50;
  let prayerTimeAdded = 0;

  const breakWindows = getBreakWindowsForDay(day);

  while (remainingTeachingMinutes > 0) {
    // If class is currently inside break window, skip to break end.
    const activeBreak = breakWindows.find(
      (window) => currentMinutes >= window.start && currentMinutes < window.end
    );
    if (activeBreak) {
      const skipped = activeBreak.end - currentMinutes;
      prayerTimeAdded += skipped;
      currentMinutes = activeBreak.end;
      continue;
    }

    const nextBreak = breakWindows.find((window) => window.start > currentMinutes);
    const boundary = nextBreak ? nextBreak.start : Number.POSITIVE_INFINITY;
    const teachableUntilBoundary = boundary - currentMinutes;
    const taughtNow = Math.min(remainingTeachingMinutes, teachableUntilBoundary);

    currentMinutes += taughtNow;
    remainingTeachingMinutes -= taughtNow;
  }

  return {
    endMinutes: currentMinutes,
    prayerTimeAdded,
  };
}

/**
 * Calculate prayer time overlap for a class session - CACHED
 */
export function getPrayerTimeOverlap(startTime: string, sks: number, day: string): number {
  // Check cache first
  const cached = PrayerOverlapCache.get(startTime, sks, day);
  if (cached !== undefined) {
    return cached;
  }

  // Calculate if not cached
  const startMinutes = TimeCache.getMinutes(startTime);
  const { prayerTimeAdded: totalPrayerTime } = simulateClassTiming(startMinutes, sks, day);

  // Store in cache
  PrayerOverlapCache.set(startTime, sks, day, totalPrayerTime);

  return totalPrayerTime;
}

/**
 * Calculate the actual class end time from `startTime`, `sks`, and `day`.
 *
 * Usage:
 * Use this when you need the real end time of a class session based on
 * teaching duration (`sks * 50` minutes) plus any additional time caused by
 * prayer/break windows on the given day. This is safer than relying on a
 * pre-filled slot `endTime` when validating overlaps, lecturer conflicts,
 * room conflicts, or movement constraints.
 *
 * Results are cached by `startTime`, `sks`, and `day` to avoid recalculating
 * the same session timing repeatedly during constraint evaluation.
 *
 * @param startTime Class start time in `HH:MM` format.
 * @param sks Credit units for the class. Each SKS contributes 50 teaching minutes.
 * @param day Day name used to resolve applicable prayer/break windows.
 * @returns The computed end time and total extra minutes added because of prayer breaks.
 *
 * @example
 * calculateEndTime('08:00', 2, 'Monday');
 * // => { endTime: '09:40', prayerTimeAdded: 0 }
 *
 * @example
 * calculateEndTime('10:00', 3, 'Monday');
 * // => { endTime: '13:20', prayerTimeAdded: 50 }
 */
export function calculateEndTime(
  startTime: string,
  sks: number,
  day: string
): { endTime: string; prayerTimeAdded: number } {
  // Check cache first
  const cached = EndTimeCache.get(startTime, sks, day);
  if (cached !== undefined) {
    return cached;
  }

  // Calculate if not cached
  const startMinutes = TimeCache.getMinutes(startTime);
  const { endMinutes, prayerTimeAdded } = simulateClassTiming(startMinutes, sks, day);

  const result = {
    endTime: TimeCache.getTimeString(endMinutes),
    prayerTimeAdded,
  };

  // Store in cache
  EndTimeCache.set(startTime, sks, day, result);

  return result;
}

/**
 * Check if start time is valid for Friday.
 * Prohibited Friday starts: 10:00, 11:40, and 12:30.
 */
export function isValidFridayStartTime(startTime: string): boolean {
  const prohibited = ['10:00', '11:40', '12:30'];
  return !prohibited.includes(startTime);
}

/**
 * Check if a class would start during prayer time
 * Break policy uses [start, end):
 * - start at break start is NOT allowed
 * - start at break end is allowed
 */
export function isStartingDuringPrayerTime(startTime: string, day: string = "Monday"): boolean {
  const startMinutes = timeToMinutes(startTime);
  // New policy: start is invalid for [breakStart, breakEnd)
  return isTimeInsideBreakWindow(startMinutes, day, true);
}
