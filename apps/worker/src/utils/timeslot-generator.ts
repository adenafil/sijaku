/**
 * Time slot generation for morning (pagi) and evening (sore) classes
 */

import type { TimeSlot, TimeSlotGenerationConfig } from "../types/index.js";
import { getBreakWindowsForDay } from "./prayer-times.js";

export const DEFAULT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Default configuration
export const DEFAULT_PAGI_CONFIG: Required<TimeSlotGenerationConfig> = {
  startTime: "07:30",
  // Keep one last morning candidate at 15:30 (15:30-16:20).
  endTime: "16:20",
  slotDuration: 50,
};

export const DEFAULT_SORE_CONFIG: Required<TimeSlotGenerationConfig> = {
  startTime: "15:30",
  endTime: "21:00",
  slotDuration: 50,
};

// Export mutable arrays (will be populated by initialization)
export let TIME_SLOTS_PAGI: TimeSlot[] = [];
export let TIME_SLOTS_SORE: TimeSlot[] = [];
export let TIME_SLOTS: TimeSlot[] = [];
export let DAYS: string[] = DEFAULT_DAYS;

/**
 * Parse time string to hours and minutes
 */
function parseTime(timeStr: string): { hour: number; minute: number } {
  const [hourStr, minuteStr] = timeStr.split(":");
  return {
    hour: parseInt(hourStr || "0", 10),
    minute: parseInt(minuteStr || "0", 10),
  };
}

/**
 * Convert time to minutes for comparison
 */
function timeToMinutes(hour: number, minute: number): number {
  return hour * 60 + minute;
}

/**
 * Generate time slots based on configuration
 */
function generateTimeSlots(
  days: string[],
  config: Required<TimeSlotGenerationConfig>
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const start = parseTime(config.startTime);
  const end = parseTime(config.endTime);
  const startMinutes = timeToMinutes(start.hour, start.minute);
  const endMinutes = timeToMinutes(end.hour, end.minute);

  for (const day of days) {
    let currentMinutes = startMinutes;
    let period = 1;
    const breakWindows = getBreakWindowsForDay(day);

    while (true) {
      if (currentMinutes >= endMinutes) {
        break;
      }

      // Skip blocked start times (inclusive at break start).
      const activeBreak = breakWindows.find(
        (window) => currentMinutes >= window.start && currentMinutes < window.end
      );
      if (activeBreak) {
        currentMinutes = activeBreak.end;
        continue;
      }

      const slotStartMinutes = currentMinutes;
      const endTimeMinutes = slotStartMinutes + config.slotDuration;
      if (endTimeMinutes > endMinutes) {
        break;
      }

      const startHour = Math.floor(slotStartMinutes / 60);
      const startMinute = slotStartMinutes % 60;
      const endHour = Math.floor(endTimeMinutes / 60);
      const endMinute = endTimeMinutes % 60;

      const slot = {
        day,
        startTime: `${startHour.toString().padStart(2, "0")}:${startMinute.toString().padStart(2, "0")}`,
        endTime: `${endHour.toString().padStart(2, "0")}:${endMinute.toString().padStart(2, "0")}`,
        period,
      };
      slots.push(slot);

      currentMinutes = endTimeMinutes;
      period++;
    }
  }

  return slots;
}

/**
 * Initialize time slots with custom configuration
 */
export function initializeTimeSlots(
  pagiConfig?: TimeSlotGenerationConfig,
  soreConfig?: TimeSlotGenerationConfig,
  customDays?: string[]
): void {
  // Merge with defaults
  const mergedPagiConfig: Required<TimeSlotGenerationConfig> = {
    ...DEFAULT_PAGI_CONFIG,
    ...pagiConfig,
  };

  const mergedSoreConfig: Required<TimeSlotGenerationConfig> = {
    ...DEFAULT_SORE_CONFIG,
    ...soreConfig,
  };

  const daysToUse = customDays || DEFAULT_DAYS;
  DAYS = daysToUse;

  // Generate slots
  TIME_SLOTS_PAGI = generateTimeSlots(daysToUse, mergedPagiConfig);
  TIME_SLOTS_SORE = generateTimeSlots(daysToUse, mergedSoreConfig);

  // Combine slots for TIME_SLOTS (preserve original logic)
  TIME_SLOTS = [...TIME_SLOTS_PAGI];

  for (const slot of TIME_SLOTS_SORE) {
    const slotTime = parseTime(slot.startTime);
    const slotMinutes = timeToMinutes(slotTime.hour, slotTime.minute);

    // Add evening slots (18:00+) to TIME_SLOTS
    if (slotMinutes >= timeToMinutes(18, 0)) {
      TIME_SLOTS.push(slot);
    }
  }
}

/**
 * Set custom time slots directly (full override mode)
 */
export function setCustomTimeSlots(pagiSlots?: TimeSlot[], soreSlots?: TimeSlot[]): void {
  if (pagiSlots) {
    TIME_SLOTS_PAGI = pagiSlots;
  }

  if (soreSlots) {
    TIME_SLOTS_SORE = soreSlots;
  }

  // Rebuild TIME_SLOTS from custom slots
  TIME_SLOTS = [...TIME_SLOTS_PAGI];

  for (const slot of TIME_SLOTS_SORE) {
    const slotTime = parseTime(slot.startTime);
    const slotMinutes = timeToMinutes(slotTime.hour, slotTime.minute);

    if (slotMinutes >= timeToMinutes(18, 0)) {
      TIME_SLOTS.push(slot);
    }
  }
}

// Auto-initialize with defaults when module is imported
initializeTimeSlots();
