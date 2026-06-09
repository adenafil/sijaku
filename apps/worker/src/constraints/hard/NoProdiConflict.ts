/**
 * HC5: No two classes from the same program can be scheduled at the same time
 * (for overlapping class sections like A, AB, B)
 * Optimized from O(N²) to O(N log N) using group-sort-shortcircuit pattern
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import {
  buildProdiDayKeys,
  timeToMinutes,
  formatProdiLabel,
  hasClassOverlap,
  sortEntriesByStartTime,
  getEndTimeInMinutes,
  startsAfterEnd,
} from '../../utils/index.js';
import type { ScheduleEntry } from '../../types/index.js';

type ConflictPair = {
  left: ScheduleEntry;
  right: ScheduleEntry;
};

function buildPairKey(left: ScheduleEntry, right: ScheduleEntry): string {
  return left.classId < right.classId
    ? `${left.classId}::${right.classId}`
    : `${right.classId}::${left.classId}`;
}

function collectProdiConflictPairs(schedule: ScheduleEntry[]): ConflictPair[] {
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

  const conflicts = new Map<string, ConflictPair>();

  for (const entries of grouped.values()) {
    if (entries.length < 2) continue;

    sortEntriesByStartTime(entries);

    for (let i = 0; i < entries.length; i++) {
      const left = entries[i]!;
      const leftEnd = getEndTimeInMinutes(left);

      for (let j = i + 1; j < entries.length; j++) {
        const right = entries[j]!;
        const rightStart = timeToMinutes(right.timeSlot.startTime);

        if (startsAfterEnd(leftEnd, rightStart)) {
          break;
        }

        if (!hasClassOverlap(left.class, right.class)) {
          continue;
        }

        const pairKey = buildPairKey(left, right);
        if (!conflicts.has(pairKey)) {
          conflicts.set(pairKey, { left, right });
        }
      }
    }
  }

  return Array.from(conflicts.values());
}

export class NoProdiConflict implements Constraint<TimetableState> {
  name = 'No Prodi Conflict';
  type = 'hard' as const;
  key = 'no_prodi_conflict';

  evaluate(state: TimetableState): number {
    const violationCount = collectProdiConflictPairs(state.schedule).length;

    if (violationCount === 0) return 1;
    return 1 / (1 + violationCount);
  }

  describe(state: TimetableState): string | undefined {
    const firstConflict = collectProdiConflictPairs(state.schedule)[0];
    if (firstConflict) {
      const { left, right } = firstConflict;
      return `Prodi ${formatProdiLabel(left.prodi)} has overlapping classes ${left.classId} (${left.class}) and ${right.classId} (${right.class}) on ${left.timeSlot.day}`;
    }

    return undefined;
  }

  getViolations(state: TimetableState): string[] {
    return collectProdiConflictPairs(state.schedule).map(({ left, right }) =>
      `Prodi ${formatProdiLabel(left.prodi)} has overlapping classes ${left.classId} (${left.class}, ${left.timeSlot.day} ${left.timeSlot.startTime}) and ${right.classId} (${right.class}, ${right.timeSlot.day} ${right.timeSlot.startTime})`
    );
  }
}
