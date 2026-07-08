/**
 * Time slot generation for morning (pagi) and evening (sore) classes
 */

import type { TimeSlot, TimeSlotGenerationConfig } from "../types/index.js";
import { getBreakWindowsForDay } from "./prayer-times.js";

export const DEFAULT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Default configuration
export const DEFAULT_PAGI_CONFIG: Required<TimeSlotGenerationConfig> = {
  startTime: "07:30",
  endTime: "16:20",
  slotDuration: 50,
};

export const DEFAULT_SORE_CONFIG: Required<TimeSlotGenerationConfig> = {
  startTime: "15:30",
  endTime: "19:20",
  slotDuration: 50,
};

// Export mutable arrays (will be populated by initialization)
export let TIME_SLOTS_PAGI: TimeSlot[] = [];
export let TIME_SLOTS_SORE: TimeSlot[] = [];
export let TIME_SLOTS: TimeSlot[] = [];
export let DAYS: string[] = DEFAULT_DAYS;

/**
 * Parses an `HH:mm` time string into numeric hour and minute parts.
 *
 * Used internally by the time-slot generator before converting config
 * boundaries such as `07:30`, `16:20`, or generated slot starts into
 * total minutes for comparison and filtering.
 *
 * Missing segments fall back to `0`, so malformed partial values like
 * `"07"` become `{ hour: 7, minute: 0 }`.
 *
 * @param timeStr Time value in the same colon-separated format used by
 * `startTime` and `endTime` across this module.
 * @returns Parsed hour and minute values.
 *
 * @example
 * parseTime("07:30");
 * // => { hour: 7, minute: 30 }
 *
 * @example
 * parseTime(DEFAULT_PAGI_CONFIG.endTime);
 * // => { hour: 16, minute: 20 }
 *
 * @example
 * const slotTime = parseTime("18:30");
 * // used before timeToMinutes(slotTime.hour, slotTime.minute)
 */
function parseTime(timeStr: string): { hour: number; minute: number } {
  const [hourStr, minuteStr] = timeStr.split(":");
  return {
    hour: parseInt(hourStr || "0", 10),
    minute: parseInt(minuteStr || "0", 10),
  };
}

/**
 * Converts hour and minute parts into total minutes since `00:00`.
 *
 * This helper is used by the time-slot generator to normalize parsed
 * times before comparing slot boundaries, checking break windows, and
 * applying the evening-slot cutoff at `18:00`.
 *
 * @param hour Hour component, typically produced by {@link parseTime}.
 * @param minute Minute component, typically produced by {@link parseTime}.
 * @returns Total elapsed minutes from midnight.
 *
 * @example
 * timeToMinutes(7, 30);
 * // => 450
 *
 * @example
 * const start = parseTime(DEFAULT_PAGI_CONFIG.startTime);
 * const startMinutes = timeToMinutes(start.hour, start.minute);
 * // => 450 for "07:30"
 *
 * @example
 * const slotTime = parseTime("18:30");
 * const slotMinutes = timeToMinutes(slotTime.hour, slotTime.minute);
 * slotMinutes >= timeToMinutes(18, 0);
 * // => true
 */
function timeToMinutes(hour: number, minute: number): number {
  return hour * 60 + minute;
}

/**
 * Generates sequential time slots for each provided day using a normalized
 * start/end boundary and a fixed slot duration.
 *
 * The generator skips any slot start that falls inside a blocked break
 * window returned by `getBreakWindowsForDay(day)`, then resumes from the
 * end of that break. Slot numbering starts from `1` for each day.
 *
 * This function is used by `initializeTimeSlots()` to build
 * `TIME_SLOTS_PAGI` and `TIME_SLOTS_SORE` from the merged default/custom
 * configuration in this module.
 *
 * @param days Days that should receive generated slots, such as
 * `DEFAULT_DAYS`.
 * @param config Fully resolved slot-generation config containing
 * `startTime`, `endTime`, and `slotDuration`.
 * @returns A flat list of generated time slots for all requested days.
 *
 * @example
 * generateTimeSlots(["Monday"], DEFAULT_PAGI_CONFIG);
 * // => generates Monday morning slots from 07:30 to 16:20
 *
 * @example
 * generateTimeSlots(["Monday"], DEFAULT_SORE_CONFIG);
 * // => Monday evening slots skip blocked starts like 18:00
 * // and continue with the next allowed boundary such as 18:30
 *
 * @example
 * const customSlots = generateTimeSlots(["Friday"], {
 *   startTime: "07:30",
 *   endTime: "12:30",
 *   slotDuration: 50,
 * });
 * // => used internally in the same shape as initializeTimeSlots(...)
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
 * Rebuilds the module-level time-slot collections using optional custom
 * pagi/sore configuration and an optional custom day list.
 *
 * Each provided config is merged with its default counterpart, so callers
 * can override only the fields they need. The function updates
 * `DAYS`, `TIME_SLOTS_PAGI`, `TIME_SLOTS_SORE`, and the combined
 * `TIME_SLOTS` array in place.
 *
 * The combined `TIME_SLOTS` intentionally preserves the existing repo
 * behavior: it includes all pagi slots, then appends only sore slots whose
 * `startTime` is `18:00` or later.
 *
 * This initializer is used both on module import and by tests/runtime code
 * that need to reset slot generation state before validation or initial
 * solution construction.
 *
 * @param pagiConfig Optional overrides for morning slot generation.
 * Missing fields fall back to `DEFAULT_PAGI_CONFIG`.
 * @param soreConfig Optional overrides for evening slot generation.
 * Missing fields fall back to `DEFAULT_SORE_CONFIG`.
 * @param customDays Optional replacement for `DEFAULT_DAYS`.
 *
 * @example
 * initializeTimeSlots();
 * // => resets DAYS, TIME_SLOTS_PAGI, TIME_SLOTS_SORE, and TIME_SLOTS
 * // using the default worker configuration
 *
 * @example
 * initializeTimeSlots({ startTime: "08:00" }, { startTime: "16:00" });
 * // => keeps default endTime/slotDuration, but shifts pagi and sore starts
 *
 * @example
 * initializeTimeSlots(undefined, undefined, ["Monday", "Friday"]);
 * // => generates slots only for the selected days
 *
 * @example
 * // Pattern used in worker tests before asserting valid slot generation.
 * beforeEach(() => {
 *   initializeTimeSlots();
 * });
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

// Auto-initialize with defaults when module is imported
initializeTimeSlots();
