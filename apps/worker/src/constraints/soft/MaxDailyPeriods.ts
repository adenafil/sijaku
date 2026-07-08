/**
 * SC: Prefer lecturers to teach no more than 9 periods/SKS per day
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../../types/index.js';

export class MaxDailyPeriods implements Constraint<TimetableState> {
  name = 'Max Daily Periods';
  key = 'max_daily_periods';
  type = 'soft' as const;
  weight: number;

  /**
   * The maximum number of periods/SKS a lecturer should ideally teach in a single day.
   * This is a soft constraint, so exceeding this limit will not invalidate the schedule,
   * but it will reduce the score of the timetable.
   */
  private static readonly GLOBAL_MAX_DAILY_PERIODS = 6;

  constructor(weight: number = 25) {
    this.weight = weight;
  }

  evaluate(state: TimetableState): number {
    const lecturerDayPeriods = this.buildLecturerDayPeriods(state.schedule);
    let totalScore = 0;
    let totalGroups = 0;

    for (const [, dayMap] of lecturerDayPeriods) {
      for (const [, periods] of dayMap) {
        totalGroups++;
        totalScore += periods > MaxDailyPeriods.GLOBAL_MAX_DAILY_PERIODS ? 0 : 1;
      }
    }

    return totalGroups === 0 ? 1 : totalScore / totalGroups;
  }

  describe(state: TimetableState): string | undefined {
    return this.getViolations(state)[0];
  }

  getViolations(state: TimetableState): string[] {
    const violations: string[] = [];
    const lecturerDayPeriods = this.buildLecturerDayPeriods(state.schedule);

    for (const [lecturerCode, dayMap] of lecturerDayPeriods) {
      for (const [day, periods] of dayMap) {
        if (periods > MaxDailyPeriods.GLOBAL_MAX_DAILY_PERIODS) {
          violations.push(
            `Lecturer ${lecturerCode} exceeds preferred max daily periods (${MaxDailyPeriods.GLOBAL_MAX_DAILY_PERIODS}) on ${day} with ${periods} periods`
          );
        }
      }
    }

    return violations;
  }

  private buildLecturerDayPeriods(schedule: ScheduleEntry[]): Map<string, Map<string, number>> {
    const lecturerDayPeriods = new Map<string, Map<string, number>>();

    for (const entry of schedule) {
      for (const lecturerCode of entry.lecturers) {
        if (!lecturerDayPeriods.has(lecturerCode)) {
          lecturerDayPeriods.set(lecturerCode, new Map());
        }

        const dayMap = lecturerDayPeriods.get(lecturerCode)!;
        dayMap.set(entry.timeSlot.day, (dayMap.get(entry.timeSlot.day) ?? 0) + entry.sks);
      }
    }

    return lecturerDayPeriods;
  }
}
