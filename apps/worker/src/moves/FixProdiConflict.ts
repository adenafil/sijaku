/**
 * Targeted move operator: Fix prodi conflicts
 *
 * This operator specifically targets schedule overlaps for classes that share
 * the same prodi and overlapping class sections.
 */

import type { MoveGenerator } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../types/index.js';
import {
  buildProdiDayKeys,
  getValidTimeSlotAndRoomCombinationsWithPriority,
  calculateEndTime,
  timeToMinutes,
  sortEntriesByStartTime,
  getEndTimeInMinutes,
  startsAfterEnd,
  hasClassOverlap,
} from '../utils/index.js';

function collectConflictingEntries(schedule: ScheduleEntry[]): ScheduleEntry[] {
  const grouped = new Map<string, ScheduleEntry[]>();

  for (const entry of schedule) {
    for (const key of buildProdiDayKeys(entry.prodi, entry.timeSlot.day)) {
      const bucket = grouped.get(key);
      if (bucket) {
        bucket.push(entry);
      } else {
        grouped.set(key, [entry]);
      }
    }
  }

  const conflicts = new Map<string, ScheduleEntry>();

  for (const entries of grouped.values()) {
    if (entries.length < 2) continue;

    sortEntriesByStartTime(entries);

    for (let i = 0; i < entries.length; i++) {
      const left = entries[i]!;
      const leftEnd = getEndTimeInMinutes(left);

      for (let j = i + 1; j < entries.length; j++) {
        const right = entries[j]!;
        const rightStart = timeToMinutes(right.timeSlot.startTime);

        if (startsAfterEnd(leftEnd, rightStart)) break;
        if (!hasClassOverlap(left.class, right.class)) continue;

        if (!conflicts.has(left.classId)) {
          conflicts.set(left.classId, left);
        }
        if (!conflicts.has(right.classId)) {
          conflicts.set(right.classId, right);
        }
      }
    }
  }

  return Array.from(conflicts.values());
}

export class FixProdiConflict implements MoveGenerator<TimetableState> {
  name = 'Fix Prodi Conflict';
  targetConstraintTypes = ['hard'] as const;
  targetConstraintKeys = ['no_prodi_conflict'];

  private findProdiConflicts(schedule: ScheduleEntry[]): ScheduleEntry[] {
    return collectConflictingEntries(schedule);
  }

  canApply(state: TimetableState): boolean {
    return this.findProdiConflicts(state.schedule).length > 0;
  }

  generate(state: TimetableState, temperature: number): TimetableState {
    const conflictingClasses = this.findProdiConflicts(state.schedule);

    if (conflictingClasses.length === 0) {
      return state;
    }

    const entry = conflictingClasses[Math.floor(Math.random() * conflictingClasses.length)]!;
    const { preferred, acceptable, all } = getValidTimeSlotAndRoomCombinationsWithPriority(
      state,
      entry,
    );

    const targetPool =
      preferred.length > 0
        ? preferred
        : acceptable.length > 0
          ? acceptable
          : all;

    if (targetPool.length === 0) {
      return state;
    }

    const combo = targetPool[Math.floor(Math.random() * targetPool.length)]!;
    const calc = calculateEndTime(combo.timeSlot.startTime, entry.sks, combo.timeSlot.day);

    entry.timeSlot = {
      period: combo.timeSlot.period,
      day: combo.timeSlot.day,
      startTime: combo.timeSlot.startTime,
      endTime: combo.timeSlot.endTime,
    };
    entry.room = combo.room;
    entry.prayerTimeAdded = calc.prayerTimeAdded;
    entry.usedRoomWhitelistFallback = !!entry.allowedRooms?.length && !entry.allowedRooms.includes(combo.room);
    entry.hasRoomCapacityOverflow = combo.capacity < entry.participants;

    const isLabRoom = combo.roomType.toLowerCase().includes('lab');
    entry.isOverflowToLab = !entry.needsLab && isLabRoom;

    return state;
  }
}
