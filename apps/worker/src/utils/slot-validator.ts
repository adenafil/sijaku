/**
 * Constraint-aware time slot validator
 *
 * This module provides functions to find valid time slots that don't violate any constraints.
 * This is a proactive approach to constraint satisfaction - we only generate moves that are valid.
 */

import type { TimetableState, ScheduleEntry, TimeSlot as TimeSlotType } from '../types/index.js';
import {
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  calculateEndTime,
  timeToMinutes,
  isStartingDuringPrayerTime,
  isValidFridayStartTime,
} from './index.js';
import { partitionRoomsByWhitelist } from './room-whitelist.js';
import {
  buildLecturerDayIndex,
  buildRoomDayIndex,
  buildProdiDayIndex,
  hasConflictInSortedRanges,
  type TimeRange,
  type ScheduleIndexes,
} from './index-builders.js';
import {
  buildProdiDayKeys,
  filterSlotsBySchedulePolicy,
  hasProdiOverlap,
  isMagisterManagementRestrictedClass,
  isSaturdayAllowedForProdi,
  isValidGenericClassTypeWindow,
  isValidMagisterManagementScheduleWindow,
  wouldViolateMagisterManagementSequence,
} from './prodi-helper.js';

const GLOBAL_MAX_DAILY_PERIODS = 9;

/**
 * Check if a time slot would cause lecturer conflict
 * Uses O(N) loop - use wouldCauseLecturerConflictIndexed for O(1) lookup
 */
function wouldCauseLecturerConflict(
  state: TimetableState,
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType
): boolean {
  // Check if any lecturer has another class at this time
  for (const lecturerCode of entry.lecturers) {
    for (const other of state.schedule) {
      if (other.classId === entry.classId) continue; // Skip self

      // Check if this lecturer teaches this other class
      if (!other.lecturers.includes(lecturerCode)) continue;

      // Check if time slots overlap and on same day
      if (other.timeSlot.day === newTimeSlot.day) {
        const [otherStartH, otherStartM] = other.timeSlot.startTime.split(':').map(Number);
        const [otherEndH, otherEndM] = other.timeSlot.endTime.split(':').map(Number);
        const [newStartH, newStartM] = newTimeSlot.startTime.split(':').map(Number);
        const [newEndH, newEndM] = newTimeSlot.endTime.split(':').map(Number);

        const otherStart = otherStartH! * 60 + otherStartM!;
        const otherEnd = otherEndH! * 60 + otherEndM!;
        const newStart = newStartH! * 60 + newStartM!;
        const newEnd = newEndH! * 60 + newEndM!;

        // Check overlap
        if (newStart < otherEnd && newEnd > otherStart) {
          return true; // Conflict!
        }
      }
    }
  }

  return false;
}

/**
 * OPTIMIZED: Check lecturer conflict using pre-built index - O(1) lookup
 */
function wouldCauseLecturerConflictIndexed(
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType,
  newStart: number,
  newEnd: number,
  lecturerIndex: Map<string, TimeRange[]>
): boolean {
  for (const lecturerCode of entry.lecturers) {
    const key = `${lecturerCode}_${newTimeSlot.day}`;
    const ranges = lecturerIndex.get(key);
    if (hasConflictInSortedRanges(ranges, newStart, newEnd, entry.classId)) {
      return true;
    }
  }
  return false;
}

/**
 * Check if a time slot would cause room conflict (if room is specified)
 * Uses O(N) loop - use wouldCauseRoomConflictIndexed for O(1) lookup
 */
function wouldCauseRoomConflict(
  state: TimetableState,
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType,
  newRoom?: string
): boolean {
  const roomToCheck = newRoom || entry.room;
  if (!roomToCheck) {
    return false; // No room assigned yet
  }

  // Check if any other class uses this room at this time
  for (const other of state.schedule) {
    if (other.classId === entry.classId) continue; // Skip self
    if (other.room !== roomToCheck) continue; // Different room

    // Check if time slots overlap and on same day
    if (other.timeSlot.day === newTimeSlot.day) {
      const [otherStartH, otherStartM] = other.timeSlot.startTime.split(':').map(Number);
      const [otherEndH, otherEndM] = other.timeSlot.endTime.split(':').map(Number);
      const [newStartH, newStartM] = newTimeSlot.startTime.split(':').map(Number);
      const [newEndH, newEndM] = newTimeSlot.endTime.split(':').map(Number);

      const otherStart = otherStartH! * 60 + otherStartM!;
      const otherEnd = otherEndH! * 60 + otherEndM!;
      const newStart = newStartH! * 60 + newStartM!;
      const newEnd = newEndH! * 60 + newEndM!;

      // Check overlap
      if (newStart < otherEnd && newEnd > otherStart) {
        return true; // Conflict!
      }
    }
  }

  return false;
}

/**
 * OPTIMIZED: Check room conflict using pre-built index - O(1) lookup
 */
function wouldCauseRoomConflictIndexed(
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType,
  newStart: number,
  newEnd: number,
  roomCode: string,
  roomIndex: Map<string, TimeRange[]>
): boolean {
  const key = `${roomCode}_${newTimeSlot.day}`;
  const ranges = roomIndex.get(key);
  return hasConflictInSortedRanges(ranges, newStart, newEnd, entry.classId);
}

/**
 * Check if a time slot would cause prodi conflict (same prodi, same time)
 * Uses O(N) loop - use wouldCauseProdiConflictIndexed for O(1) lookup
 */
function wouldCauseProdiConflict(
  state: TimetableState,
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType
): boolean {
  // Check if any class from same prodi has a time conflict
  for (const other of state.schedule) {
    if (other.classId === entry.classId) continue; // Skip self
    if (!hasProdiOverlap(other.prodi, entry.prodi)) continue; // Different prodi

    // Check if time slots overlap and on same day
    if (other.timeSlot.day === newTimeSlot.day) {
      const [otherStartH, otherStartM] = other.timeSlot.startTime.split(':').map(Number);
      const [otherEndH, otherEndM] = other.timeSlot.endTime.split(':').map(Number);
      const [newStartH, newStartM] = newTimeSlot.startTime.split(':').map(Number);
      const [newEndH, newEndM] = newTimeSlot.endTime.split(':').map(Number);

      const otherStart = otherStartH! * 60 + otherStartM!;
      const otherEnd = otherEndH! * 60 + otherEndM!;
      const newStart = newStartH! * 60 + newStartM!;
      const newEnd = newEndH! * 60 + newEndM!;

      // Check overlap
      if (newStart < otherEnd && newEnd > otherStart) {
        return true; // Conflict!
      }
    }
  }

  return false;
}

/**
 * OPTIMIZED: Check prodi conflict using pre-built index - O(1) lookup
 */
function wouldCauseProdiConflictIndexed(
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType,
  newStart: number,
  newEnd: number,
  prodiIndex: Map<string, TimeRange[]>
): boolean {
  return buildProdiDayKeys(entry.prodi, newTimeSlot.day).some((key) => {
    const ranges = prodiIndex.get(key);
    return hasConflictInSortedRanges(ranges, newStart, newEnd, entry.classId);
  });
}

/**
 * Check if class type matches time slot
 * - Evening classes (sore): 15:30 - 17:59
 * - Morning classes (pagi): 07:00 - 15:30
 */
function wouldViolateClassTypeTime(
  prodi: string | string[],
  classType: string,
  startTime: string
): boolean {
  return !isMagisterManagementRestrictedClass(prodi)
    && !isValidGenericClassTypeWindow(startTime, classType);
}

function wouldViolateMagisterManagementScheduleWindow(
  prodi: string | string[],
  day: string,
  startTime: string,
): boolean {
  return isMagisterManagementRestrictedClass(prodi)
    && !isValidMagisterManagementScheduleWindow(day, startTime);
}

function wouldCreateMagisterManagementSequenceGap(
  state: TimetableState,
  entry: ScheduleEntry,
  newTimeSlot: TimeSlotType,
): boolean {
  const candidateEntry: ScheduleEntry = {
    ...entry,
    timeSlot: newTimeSlot,
  };

  return wouldViolateMagisterManagementSequence(state.schedule, candidateEntry);
}

/**
 * Check if Saturday restriction is violated (only MM can have Saturday classes)
 */
function wouldViolateSaturdayRestriction(
  prodi: string | string[],
  day: string,
): boolean {
  if (day !== 'Saturday') {
    return false;
  }
  return !isSaturdayAllowedForProdi(prodi);
}

/**
 * Check if class would start during break time.
 * Invalid window is [start, end), so break start is blocked.
 */
function wouldStartDuringPrayerTime(day: string, startTime: string): boolean {
  return isStartingDuringPrayerTime(startTime, day);
}

/**
 * Check if a Friday class starts at a prohibited start time.
 */
function wouldViolateFridayStartRestriction(day: string, startTime: string): boolean {
  return day === 'Friday' && !isValidFridayStartTime(startTime);
}

/**
 * Check if a Friday class overlaps with Friday prayer window (11:40 - 13:10).
 * Boundary rule is strict: classes ending exactly at 11:40 are violations.
 */
function wouldOverlapFridayPrayerWindow(day: string, startTime: string, endTime: string): boolean {
  if (day !== 'Friday') {
    return false;
  }

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  const prayerStart = 11 * 60 + 40;
  const prayerEnd = 13 * 60 + 10;

  return startMinutes < prayerEnd && endMinutes >= prayerStart;
}

/**
 * Get all valid time slots for a class entry that don't violate any hard constraints
 *
 * @param state - Current timetable state
 * @param entry - The class entry to find slots for
 * @param checkRoom - Whether to check room conflicts (optional, default false by default for more flexibility)
 * @param strictMode - If false, relaxes some constraints when no slots found (default: true)
 * @returns Array of valid time slots
 */
export function getValidTimeSlots(
  state: TimetableState,
  entry: ScheduleEntry,
  checkRoom: boolean = false,
  strictMode: boolean = true
): Array<{ day: string; startTime: string; endTime: string; period: number }> {
  const validSlots: Array<{ day: string; startTime: string; endTime: string; period: number }> = [];

  // Get base time slots based on class type
  const baseSlots = filterSlotsBySchedulePolicy(
    [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE],
    entry.classType,
    entry.prodi,
  );

  for (const slot of baseSlots) {
    // Calculate end time for this class at this slot
    const calc = calculateEndTime(slot.startTime, entry.sks, slot.day);
    const endTime = calc.endTime;

    const newTimeSlot: TimeSlotType = {
      period: slot.period,
      day: slot.day,
      startTime: slot.startTime,
      endTime: endTime,
    };

    // Check all hard constraints
    let isValid = true;
    // 1. Saturday restriction
    if (wouldViolateSaturdayRestriction(entry.prodi, slot.day)) {
      isValid = false;
    }

    // 2. Class type time match
    if (isValid && wouldViolateMagisterManagementScheduleWindow(entry.prodi, slot.day, slot.startTime)) {
      isValid = false;
    }

    // 3. Class type time match
    if (isValid && wouldViolateClassTypeTime(entry.prodi, entry.classType, slot.startTime)) {
      isValid = false;
    }

    // 4. Prayer time start
    if (isValid && wouldStartDuringPrayerTime(slot.day, slot.startTime)) {
      isValid = false;
    }

    // 4. Friday start restriction
    if (isValid && wouldViolateFridayStartRestriction(slot.day, slot.startTime)) {
      isValid = false;
    }

    // 5. Friday prayer overlap
    if (isValid && wouldOverlapFridayPrayerWindow(slot.day, slot.startTime, endTime)) {
      isValid = false;
    }

    // 6. Lecturer conflict
    if (isValid && wouldCauseLecturerConflict(state, entry, newTimeSlot)) {
      isValid = false;
    }

    // 7. Room conflict (optional)
    if (isValid && checkRoom && wouldCauseRoomConflict(state, entry, newTimeSlot)) {
      isValid = false;
    }

    // 8. Prodi conflict
    if (isValid && wouldCauseProdiConflict(state, entry, newTimeSlot)) {
      isValid = false;
    }

    // 9. MM same-cohort sequence gap
    if (isValid && wouldCreateMagisterManagementSequenceGap(state, entry, newTimeSlot)) {
      isValid = false;
    }

    // If passed all checks, add to valid slots
    if (isValid) {
      validSlots.push({
        day: slot.day,
        startTime: slot.startTime,
        endTime: endTime,
        period: slot.period,
      });
    }
  }

  // FALLBACK: If no valid slots found and not in strict mode, relax some constraints
  if (validSlots.length === 0 && !strictMode) {
    // Try again with relaxed constraints (allow some conflicts but avoid critical ones)
    for (const slot of baseSlots) {
      const calc = calculateEndTime(slot.startTime, entry.sks, slot.day);
      const endTime = calc.endTime;

      const newTimeSlot: TimeSlotType = {
        period: slot.period,
        day: slot.day,
        startTime: slot.startTime,
        endTime: endTime,
      };

      // Only check critical constraints
      let isValid = true;

      // Must check: Saturday, class type, prayer-time start, Friday restrictions
      if (wouldViolateSaturdayRestriction(entry.prodi, slot.day)) isValid = false;
      if (isValid && wouldViolateMagisterManagementScheduleWindow(entry.prodi, slot.day, slot.startTime)) isValid = false;
      if (isValid && wouldViolateClassTypeTime(entry.prodi, entry.classType, slot.startTime)) isValid = false;
      if (isValid && wouldStartDuringPrayerTime(slot.day, slot.startTime)) isValid = false;
      if (isValid && wouldViolateFridayStartRestriction(slot.day, slot.startTime)) isValid = false;
      if (isValid && wouldOverlapFridayPrayerWindow(slot.day, slot.startTime, endTime)) isValid = false;
      if (isValid && wouldCreateMagisterManagementSequenceGap(state, entry, newTimeSlot)) isValid = false;

      if (isValid) {
        validSlots.push({
          day: slot.day,
          startTime: slot.startTime,
          endTime: endTime,
          period: slot.period,
        });
      }
    }
  }

  return validSlots;
}

/**
 * Get valid time slots with prioritization
 *
 * Returns slots grouped by priority:
 * - preferred: Slots on non-Friday days (safer, fewer restrictions)
 * - acceptable: Valid Friday slots
 *
 * @param state - Current timetable state
 * @param entry - The class entry to find slots for
 * @returns Object with preferred and acceptable slots
 */
export function getValidTimeSlotsWithPriority(
  state: TimetableState,
  entry: ScheduleEntry
): {
  preferred: Array<{ day: string; startTime: string; endTime: string; period: number }>;
  acceptable: Array<{ day: string; startTime: string; endTime: string; period: number }>;
  all: Array<{ day: string; startTime: string; endTime: string; period: number }>;
} {
  // Don't check room conflicts for more flexibility
  const allValid = getValidTimeSlots(state, entry, false, true);

  const preferred = allValid.filter(slot => slot.day !== 'Friday');
  const acceptable = allValid.filter(slot => slot.day === 'Friday');

  return {
    preferred,
    acceptable,
    all: allValid,
  };
}

/**
 * OPTIMIZED: Get all valid time slots using pre-built indexes
 * 
 * This builds indexes once at the start, then uses O(1) lookups for each slot.
 * Complexity: O(N + S) instead of O(N × S) where S = number of time slots
 *
 * @param state - Current timetable state
 * @param entry - The class entry to find slots for
 * @param strictMode - If false, relaxes some constraints when no slots found (default: true)
 * @returns Array of valid time slots
 */
export function getValidTimeSlotsWithIndexes(
  state: TimetableState,
  entry: ScheduleEntry,
  strictMode: boolean = true
): Array<{ day: string; startTime: string; endTime: string; period: number }> {
  const validSlots: Array<{ day: string; startTime: string; endTime: string; period: number }> = [];

  // Build indexes ONCE - O(N)
  const lecturerIndex = buildLecturerDayIndex(state.schedule);
  const prodiIndex = buildProdiDayIndex(state.schedule);
  
  // Pre-compute lecturer day periods for max daily check
  const lecturerDayPeriods = new Map<string, number>();
  for (const other of state.schedule) {
    if (other.classId === entry.classId) continue;
    for (const lec of other.lecturers) {
      const key = `${lec}_${other.timeSlot.day}`;
      lecturerDayPeriods.set(key, (lecturerDayPeriods.get(key) || 0) + other.sks);
    }
  }
  const lecturerMap = new Map(state.lecturers.map(l => [l.Code, l]));

  // Get base time slots based on class type
  const baseSlots = filterSlotsBySchedulePolicy(
    [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE],
    entry.classType,
    entry.prodi,
  );

  for (const slot of baseSlots) {
    // Calculate end time for this class at this slot
    const calc = calculateEndTime(slot.startTime, entry.sks, slot.day);
    const endTime = calc.endTime;
    
    // Pre-compute time in minutes for indexed lookups
    const newStart = timeToMinutes(slot.startTime);
    const newEnd = timeToMinutes(endTime);

    const newTimeSlot: TimeSlotType = {
      period: slot.period,
      day: slot.day,
      startTime: slot.startTime,
      endTime: endTime,
    };

    // Check all hard constraints
    let isValid = true;

    // 1. Saturday restriction
    if (wouldViolateSaturdayRestriction(entry.prodi, slot.day)) {
      isValid = false;
    }

    // 2. Class type time match
    if (isValid && wouldViolateMagisterManagementScheduleWindow(entry.prodi, slot.day, slot.startTime)) {
      isValid = false;
    }

    // 3. Class type time match
    if (isValid && wouldViolateClassTypeTime(entry.prodi, entry.classType, slot.startTime)) {
      isValid = false;
    }

    // 3. Prayer time start
    if (isValid && wouldStartDuringPrayerTime(slot.day, slot.startTime)) {
      isValid = false;
    }

    // 4. Friday start restriction
    if (isValid && wouldViolateFridayStartRestriction(slot.day, slot.startTime)) {
      isValid = false;
    }

    // 5. Friday prayer overlap
    if (isValid && wouldOverlapFridayPrayerWindow(slot.day, slot.startTime, endTime)) {
      isValid = false;
    }

    // 6. Lecturer conflict - INDEXED O(1) instead of O(N)
    if (isValid && wouldCauseLecturerConflictIndexed(entry, newTimeSlot, newStart, newEnd, lecturerIndex)) {
      isValid = false;
    }

    // 7. Prodi conflict - INDEXED O(1) instead of O(N)
    if (isValid && wouldCauseProdiConflictIndexed(entry, newTimeSlot, newStart, newEnd, prodiIndex)) {
      isValid = false;
    }

    // 8. Max daily periods - global limit, not lecturer-specific input
    if (isValid) {
      let wouldViolate = false;
      for (const lecturerCode of entry.lecturers) {
        const key = `${lecturerCode}_${slot.day}`;
        const existingPeriods = lecturerDayPeriods.get(key) || 0;
        if (existingPeriods + entry.sks > GLOBAL_MAX_DAILY_PERIODS) {
          wouldViolate = true;
          break;
        }
      }
      if (wouldViolate) {
        isValid = false;
      }
    }

    // 9. MM same-cohort sequence gap
    if (isValid && wouldCreateMagisterManagementSequenceGap(state, entry, newTimeSlot)) {
      isValid = false;
    }

    // If passed all checks, add to valid slots
    if (isValid) {
      validSlots.push({
        day: slot.day,
        startTime: slot.startTime,
        endTime: endTime,
        period: slot.period,
      });
    }
  }

  // FALLBACK: If no valid slots found and not in strict mode, relax some constraints
  if (validSlots.length === 0 && !strictMode) {
    for (const slot of baseSlots) {
      const calc = calculateEndTime(slot.startTime, entry.sks, slot.day);
      const endTime = calc.endTime;

      let isValid = true;

      if (wouldViolateSaturdayRestriction(entry.prodi, slot.day)) isValid = false;
      if (isValid && wouldViolateMagisterManagementScheduleWindow(entry.prodi, slot.day, slot.startTime)) isValid = false;
      if (isValid && wouldViolateClassTypeTime(entry.prodi, entry.classType, slot.startTime)) isValid = false;
      if (isValid && wouldStartDuringPrayerTime(slot.day, slot.startTime)) isValid = false;
      if (isValid && wouldViolateFridayStartRestriction(slot.day, slot.startTime)) isValid = false;
      if (isValid && wouldOverlapFridayPrayerWindow(slot.day, slot.startTime, endTime)) isValid = false;
      const newTimeSlot: TimeSlotType = {
        period: slot.period,
        day: slot.day,
        startTime: slot.startTime,
        endTime,
      };
      if (isValid && wouldCreateMagisterManagementSequenceGap(state, entry, newTimeSlot)) isValid = false;

      if (isValid) {
        validSlots.push({
          day: slot.day,
          startTime: slot.startTime,
          endTime: endTime,
          period: slot.period,
        });
      }
    }
  }

  return validSlots;
}

/**
 * Get valid time slot + room combinations
 *
 * This is the ULTIMATE constraint-aware function that returns combinations of
 * time slots and rooms that are guaranteed to be valid.
 *
 * @param state - Current timetable state
 * @param entry - The class entry to find slots for
 * @returns Array of valid {timeSlot, room} combinations
 */
export function getValidTimeSlotAndRoomCombinations(
  state: TimetableState,
  entry: ScheduleEntry
): Array<{
  timeSlot: { day: string; startTime: string; endTime: string; period: number };
  room: string;
  roomType: string;
  capacity: number;
}> {
  const validCombinations: Array<{
    timeSlot: { day: string; startTime: string; endTime: string; period: number };
    room: string;
    roomType: string;
    capacity: number;
  }> = [];

  // Get all valid time slots first
  const validTimeSlots = getValidTimeSlots(state, entry, false); // Don't check room conflicts yet

  // For each valid time slot, find available rooms
  for (const timeSlot of validTimeSlots) {
    // Filter suitable rooms
    const suitableRooms = state.rooms.filter(room => {
      // 1. Check capacity
      if (room.Capacity < entry.participants) return false;

      // 2. Check if lab requirement matches
      if (entry.needsLab && !room.Type.toLowerCase().includes('lab')) return false;

      // 3. Check if room is available at this time slot (no conflict)
      const hasConflict = state.schedule.some(other => {
        if (other.classId === entry.classId) return false; // Skip self
        if (other.room !== room.Code) return false; // Different room

        // Check if time slots overlap on same day
        if (other.timeSlot.day !== timeSlot.day) return false;

        const [otherStartH, otherStartM] = other.timeSlot.startTime.split(':').map(Number);
        const [otherEndH, otherEndM] = other.timeSlot.endTime.split(':').map(Number);
        const [newStartH, newStartM] = timeSlot.startTime.split(':').map(Number);
        const [newEndH, newEndM] = timeSlot.endTime.split(':').map(Number);

        const otherStart = otherStartH! * 60 + otherStartM!;
        const otherEnd = otherEndH! * 60 + otherEndM!;
        const newStart = newStartH! * 60 + newStartM!;
        const newEnd = newEndH! * 60 + newEndM!;

        return newStart < otherEnd && newEnd > otherStart;
      });

      if (hasConflict) return false;

      return true;
    });

    const { preferred, fallback } = partitionRoomsByWhitelist(
      entry,
      suitableRooms,
      (room) => room.Code,
    );
    const prioritizedRooms = preferred.length > 0 ? preferred : fallback;

    // Add all combinations of this time slot with prioritized rooms
    for (const room of prioritizedRooms) {
      validCombinations.push({
        timeSlot: {
          day: timeSlot.day,
          startTime: timeSlot.startTime,
          endTime: timeSlot.endTime,
          period: timeSlot.period,
        },
        room: room.Code,
        roomType: room.Type,
        capacity: room.Capacity,
      });
    }
  }

  return validCombinations;
}

/**
 * Get valid time slot + room combinations with prioritization
 *
 * Returns combinations grouped by priority:
 * - preferred: Non-Friday time slots with available rooms
 * - acceptable: Friday time slots with available rooms
 *
 * @param state - Current timetable state
 * @param entry - The class entry to find slots for
 * @returns Object with preferred and acceptable combinations
 */
export function getValidTimeSlotAndRoomCombinationsWithPriority(
  state: TimetableState,
  entry: ScheduleEntry
): {
  preferred: Array<{
    timeSlot: { day: string; startTime: string; endTime: string; period: number };
    room: string;
    roomType: string;
    capacity: number;
  }>;
  acceptable: Array<{
    timeSlot: { day: string; startTime: string; endTime: string; period: number };
    room: string;
    roomType: string;
    capacity: number;
  }>;
  all: Array<{
    timeSlot: { day: string; startTime: string; endTime: string; period: number };
    room: string;
    roomType: string;
    capacity: number;
  }>;
} {
  const allCombinations = getValidTimeSlotAndRoomCombinations(state, entry);

  const { preferred: whitelistCombinations, fallback: fallbackCombinations } =
    partitionRoomsByWhitelist(entry, allCombinations, (combo) => combo.room);

  // Whitelist-first globally, then fallback.
  // Keep non-Friday before Friday inside each bucket.
  const preferred = [
    ...whitelistCombinations.filter((combo) => combo.timeSlot.day !== 'Friday'),
    ...whitelistCombinations.filter((combo) => combo.timeSlot.day === 'Friday'),
  ];
  const acceptable = [
    ...fallbackCombinations.filter((combo) => combo.timeSlot.day !== 'Friday'),
    ...fallbackCombinations.filter((combo) => combo.timeSlot.day === 'Friday'),
  ];

  return {
    preferred,
    acceptable,
    all: [...preferred, ...acceptable],
  };
}

/**
 * Check if a specific time slot would be valid for a class
 *
 * @param state - Current timetable state
 * @param entry - The class entry
 * @param timeSlot - The time slot to check
 * @returns true if valid, false otherwise
 */
export function isTimeSlotValid(
  state: TimetableState,
  entry: ScheduleEntry,
  timeSlot: TimeSlotType
): boolean {
  const calculatedEndTime = calculateEndTime(timeSlot.startTime, entry.sks, timeSlot.day).endTime;
  const normalizedTimeSlot: TimeSlotType = {
    ...timeSlot,
    endTime: calculatedEndTime,
  };

  // Run all constraint checks
  if (wouldViolateSaturdayRestriction(entry.prodi, normalizedTimeSlot.day)) return false;
  if (wouldViolateMagisterManagementScheduleWindow(entry.prodi, normalizedTimeSlot.day, normalizedTimeSlot.startTime)) return false;
  if (wouldViolateClassTypeTime(entry.prodi, entry.classType, normalizedTimeSlot.startTime)) return false;
  if (wouldStartDuringPrayerTime(normalizedTimeSlot.day, normalizedTimeSlot.startTime)) return false;
  if (wouldViolateFridayStartRestriction(normalizedTimeSlot.day, normalizedTimeSlot.startTime)) return false;
  if (
    wouldOverlapFridayPrayerWindow(
      normalizedTimeSlot.day,
      normalizedTimeSlot.startTime,
      normalizedTimeSlot.endTime
    )
  ) {
    return false;
  }
  if (wouldCauseLecturerConflict(state, entry, normalizedTimeSlot)) return false;
  if (wouldCauseRoomConflict(state, entry, normalizedTimeSlot)) return false;
  if (wouldCauseProdiConflict(state, entry, normalizedTimeSlot)) return false;
  if (wouldCreateMagisterManagementSequenceGap(state, entry, normalizedTimeSlot)) return false;

  return true;
}
