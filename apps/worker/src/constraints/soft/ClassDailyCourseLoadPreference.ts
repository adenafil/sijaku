/**
 * SC9: Prefer no more than 2 courses per class-entry per day
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import { countCoursesByClassDay } from '../shared/class-daily-course-count.js';

export class ClassDailyCourseLoadPreference implements Constraint<TimetableState> {
  name = 'Class Daily Course Load Preference';
  type = 'soft' as const;
  weight: number;

  constructor(weight: number = 35) {
    this.weight = weight;
  }

  evaluate(state: TimetableState): number {
    const counts = countCoursesByClassDay(state.schedule);
    let totalScore = 0;
    let totalGroups = 0;

    for (const [, dayMap] of counts) {
      for (const [, count] of dayMap) {
        totalGroups++;
        totalScore += this.scoreForCount(count);
      }
    }

    return totalGroups === 0 ? 1 : totalScore / totalGroups;
  }

  describe(): string {
    return 'Prefer <=2 courses per class-entry per day';
  }

  getViolations(state: TimetableState): string[] {
    const violations: string[] = [];
    const counts = countCoursesByClassDay(state.schedule);

    for (const [classEntry, dayMap] of counts) {
      for (const [day, count] of dayMap) {
        if (count > 2) {
          violations.push(
            `Class entry ${classEntry} has ${count} courses on ${day} (preferred <=2)`
          );
        }
      }
    }

    return violations;
  }

  private scoreForCount(count: number): number {
    if (count <= 2) return 1.0;
    if (count === 3) return 0.35;
    return 0;
  }
}

