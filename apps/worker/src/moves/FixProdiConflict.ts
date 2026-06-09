/**
 * Targeted move operator: Fix prodi conflicts
 *
 * This operator specifically targets schedule overlaps for classes that share
 * the same prodi and overlapping class sections.
 */

import type { MoveGenerator } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../types/index.js';
import {
  getValidTimeSlotAndRoomCombinationsWithPriority,
  calculateEndTime,
  timeToMinutes,
  groupScheduleByKey,
  sortEntriesByStartTime,
  getEndTimeInMinutes,
  startsAfterEnd,
  hasProdiOverlap,
  hasClassOverlap,
} from '../utils/index.js';

export class FixProdiConflict implements MoveGenerator<TimetableState> {
  name = 'Fix Prodi Conflict';
  targetConstraintTypes = ['hard'] as const;
  targetConstraintKeys = ['no_prodi_conflict'];

  private findProdiConflicts(schedule: ScheduleEntry[]): ScheduleEntry[] {
    const conflicts = new Set<ScheduleEntry>();
    const dayGroups = groupScheduleByKey(schedule, (entry) => entry.timeSlot.day);

    for (const entries of dayGroups.values()) {
      if (entries.length < 2) continue;

      sortEntriesByStartTime(entries);

      for (let i = 0; i < entries.length; i++) {
        const entry1 = entries[i]!;
        const end1 = getEndTimeInMinutes(entry1);

        for (let j = i + 1; j < entries.length; j++) {
          const entry2 = entries[j]!;
          const start2 = timeToMinutes(entry2.timeSlot.startTime);

          if (startsAfterEnd(end1, start2)) break;

          if (!hasProdiOverlap(entry1.prodi, entry2.prodi)) continue;
          if (!hasClassOverlap(entry1.class, entry2.class)) continue;

          conflicts.add(entry1);
          conflicts.add(entry2);
        }
      }
    }

    return Array.from(conflicts);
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
