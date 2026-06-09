import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import { collectMagisterManagementSequenceViolations } from '../../utils/index.js';

export class MagisterManagementSequentialClasses implements Constraint<TimetableState> {
  name = 'Magister Management Sequential Classes';
  type = 'hard' as const;
  key = 'magister_management_sequential_classes';

  evaluate(state: TimetableState): number {
    const violationCount = collectMagisterManagementSequenceViolations(state.schedule).length;

    if (violationCount === 0) {
      return 1;
    }

    return 1 / (1 + violationCount);
  }

  describe(state: TimetableState): string | undefined {
    const violation = collectMagisterManagementSequenceViolations(state.schedule)[0];
    if (!violation) {
      return undefined;
    }

    return `Magister Manajemen/S2 Manajemen cohort ${violation.classGroup} (${violation.prodiLabel}) has an illegal ${violation.effectiveGapMinutes}-minute gap between ${violation.previousEntry.classId} and ${violation.nextEntry.classId} on ${violation.day}`;
  }

  getViolations(state: TimetableState): string[] {
    return collectMagisterManagementSequenceViolations(state.schedule).map((violation) =>
      `Magister Manajemen/S2 Manajemen cohort ${violation.classGroup} (${violation.prodiLabel}) has an illegal ${violation.effectiveGapMinutes}-minute gap between ${violation.previousEntry.classId} (${violation.previousEntry.timeSlot.startTime}-${violation.previousEntry.timeSlot.endTime}) and ${violation.nextEntry.classId} (${violation.nextEntry.timeSlot.startTime}-${violation.nextEntry.timeSlot.endTime}) on ${violation.day}`,
    );
  }
}
