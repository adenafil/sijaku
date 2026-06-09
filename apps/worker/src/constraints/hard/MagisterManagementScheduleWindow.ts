import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import {
  formatProdiLabel,
  isMagisterManagementRestrictedClass,
  isValidMagisterManagementScheduleWindow,
} from '../../utils/index.js';

export class MagisterManagementScheduleWindow implements Constraint<TimetableState> {
  name = 'Magister Management Schedule Window';
  type = 'hard' as const;
  key = 'magister_management_schedule_window';

  evaluate(state: TimetableState): number {
    let violationCount = 0;

    for (const entry of state.schedule) {
      if (!this.isViolation(entry)) {
        continue;
      }

      violationCount += 1;
    }

    if (violationCount === 0) return 1;
    return 1 / (1 + violationCount);
  }

  describe(state: TimetableState): string | undefined {
    for (const entry of state.schedule) {
      if (!this.isViolation(entry)) {
        continue;
      }

      return `Magister Manajemen/S2 Manajemen class ${entry.classId} from ${formatProdiLabel(entry.prodi)} is scheduled at ${entry.timeSlot.day} ${entry.timeSlot.startTime}, but MM classes may only start at 15:30 or 18:30 on Thursday/Friday and at Saturday morning worker slots or 15:30/18:30 on Saturday`;
    }

    return undefined;
  }

  getViolations(state: TimetableState): string[] {
    const violations: string[] = [];

    for (const entry of state.schedule) {
      if (!this.isViolation(entry)) {
        continue;
      }

      violations.push(
        `Magister Manajemen/S2 Manajemen class ${entry.classId} (${entry.className}) from ${formatProdiLabel(entry.prodi)} is scheduled at ${entry.timeSlot.day} ${entry.timeSlot.startTime}, but MM classes may only start at 15:30 or 18:30 on Thursday/Friday and at Saturday morning worker slots or 15:30/18:30 on Saturday`,
      );
    }

    return violations;
  }

  private isViolation(entry: TimetableState['schedule'][number]): boolean {
    if (!isMagisterManagementRestrictedClass(entry.prodi)) {
      return false;
    }

    return !isValidMagisterManagementScheduleWindow(entry.timeSlot.day, entry.timeSlot.startTime);
  }
}
