/**
 * Time calculation utilities - with caching for performance
 */

import { getBreakWindowsForDay, isTimeInsideBreakWindow } from "./prayer-times.js";
import { TimeCache, EndTimeCache, PrayerOverlapCache } from "./cache.js";

/**
 * Convert time string (HH:MM) to minutes from midnight - CACHED
 */
export function timeToMinutes(time: string): number {
  return TimeCache.getMinutes(time);
}

/**
 * Convert minutes from midnight to time string (HH:MM) - CACHED
 */
export function minutesToTime(minutes: number): string {
  return TimeCache.getTimeString(minutes);
}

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
 * Calculate end time for a class including prayer time - CACHED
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
 * Check if start time is valid for Friday (cannot start at 11:00, 12:00, 13:00)
 */
export function isValidFridayStartTime(startTime: string): boolean {
  // Cannot start at exactly 11:00, 12:00, or 13:00
  // But 13:20, 13:30, etc are OK!
  const prohibited = ['11:00', '11:40', '12:00', '12:30', '13:00'];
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
