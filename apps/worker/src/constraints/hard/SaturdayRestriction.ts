/**
 * HC9: Only Magister Manajemen can have classes on Saturday
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import { formatProdiLabel, isSaturdayAllowedForProdi } from '../../utils/index.js';

export class SaturdayRestriction implements Constraint<TimetableState> {
  name = 'Saturday Restriction';
  type = 'hard' as const;

  evaluate(state: TimetableState): number {
    const { schedule } = state;
    let violationCount = 0;

    for (const entry of schedule) {
      if (entry.timeSlot.day === 'Saturday') {
        if (!isSaturdayAllowedForProdi(entry.prodi)) {
          violationCount++;
        }
      }
    }

    if (violationCount === 0) return 1;
    return 1 / (1 + violationCount);
  }

  describe(state: TimetableState): string | undefined {
    const { schedule } = state;

    for (const entry of schedule) {
      if (entry.timeSlot.day === 'Saturday') {
        if (!isSaturdayAllowedForProdi(entry.prodi)) {
          return `Only Magister Manajemen allowed on Saturday, but class ${entry.classId} is from ${formatProdiLabel(entry.prodi)}`;
        }
      }
    }

    return undefined;
  }

  getViolations(state: TimetableState): string[] {
    const { schedule } = state;
    const violations: string[] = [];

    for (const entry of schedule) {
      if (entry.timeSlot.day === 'Saturday') {
        if (!isSaturdayAllowedForProdi(entry.prodi)) {
          violations.push(
            `Only Magister Manajemen allowed on Saturday, but class ${entry.classId} (${entry.className}) is from ${formatProdiLabel(entry.prodi)}`
          );
        }
      }
    }

    return violations;
  }
}
