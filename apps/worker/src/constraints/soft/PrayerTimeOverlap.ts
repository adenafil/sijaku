/**
 * SC5: Minimize prayer time overlaps
 * Penalizes classes that overlap with prayer times
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import { getPrayerTimeOverlap, calculateEndTime } from '../../utils/index.js';

export class PrayerTimeOverlap implements Constraint<TimetableState> {
  name = 'Prayer Time Overlap';
  type = 'soft' as const;
  weight: number;

  constructor(weight: number = 12) {
    this.weight = weight;
  }

  evaluate(state: TimetableState): number {
    const { schedule } = state;
    let totalScore = 0;
    let count = 0;

    for (const entry of schedule) {
      count++;

      const prayerTime = getPrayerTimeOverlap(
        entry.timeSlot.startTime,
        entry.sks,
        entry.timeSlot.day
      );

      if (prayerTime === 0) {
        totalScore += 1;
      } else {
        // Score decreases based on overlap duration
        totalScore += Math.max(0.5, 1 - prayerTime / 100);
      }
    }

    return count > 0 ? totalScore / count : 1;
  }

  describe(): string {
    return 'Classes overlapping with prayer break times';
  }

  getViolations(state: TimetableState): string[] {
    const { schedule } = state;
    const violations: string[] = [];

    for (const entry of schedule) {
      const prayerTime = getPrayerTimeOverlap(
        entry.timeSlot.startTime,
        entry.sks,
        entry.timeSlot.day
      );

      if (prayerTime > 0) {
        const endTime = calculateEndTime(
          entry.timeSlot.startTime,
          entry.sks,
          entry.timeSlot.day
        );

        violations.push(
          `Class ${entry.classId} (${entry.timeSlot.startTime}-${endTime.endTime} on ${entry.timeSlot.day}) overlaps with prayer time (${prayerTime} minutes overlap)`
        );
      }
    }

    return violations;
  }
}
