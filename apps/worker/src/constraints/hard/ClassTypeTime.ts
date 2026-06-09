/**
 * HC8: Class type must match time slot (morning/evening)
 * - Evening classes (sore) must start at or after 15:30
 * - Morning classes (pagi) can start until 15:30 (inclusive)
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState } from '../../types/index.js';
import {
  isMagisterManagementRestrictedClass,
  isValidGenericClassTypeWindow,
} from '../../utils/index.js';

export class ClassTypeTime implements Constraint<TimetableState> {
  name = 'Class Type Time Match';
  type = 'hard' as const;
  key = 'class_type_time';

  evaluate(state: TimetableState): number {
    const { schedule } = state;
    let violationCount = 0;

    for (const entry of schedule) {
      if (this.shouldSkipClassTypeRule(entry)) {
        continue;
      }

      if (!this.isValidClassTypeTime(entry.timeSlot.startTime, entry.classType)) {
        violationCount++;
      }
    }

    if (violationCount === 0) return 1;
    return 1 / (1 + violationCount);
  }

  describe(state: TimetableState): string | undefined {
    const { schedule } = state;

    for (const entry of schedule) {
      if (this.shouldSkipClassTypeRule(entry)) {
        continue;
      }

      if (!this.isValidClassTypeTime(entry.timeSlot.startTime, entry.classType)) {
        const [hour, minute] = entry.timeSlot.startTime.split(':').map(Number);
        const startMinutes = hour! * 60 + minute!;
        if (entry.classType === 'sore') {
          if (startMinutes < 15 * 60 + 30) {
            return `Evening class ${entry.classId} starting too early at ${entry.timeSlot.startTime} (must be >= 15:30)`;
          } else {
            return `Evening class ${entry.classId} starting too late at ${entry.timeSlot.startTime} (must be < 21:00)`;
          }
        } else {
          return `Morning class ${entry.classId} starting too late at ${entry.timeSlot.startTime} (must be <= 15:30)`;
        }
      }
    }

    return undefined;
  }

  getViolations(state: TimetableState): string[] {
    const { schedule } = state;
    const violations: string[] = [];

    for (const entry of schedule) {
      if (this.shouldSkipClassTypeRule(entry)) {
        continue;
      }

      if (!this.isValidClassTypeTime(entry.timeSlot.startTime, entry.classType)) {
        const [hour, minute] = entry.timeSlot.startTime.split(':').map(Number);
        const startMinutes = hour! * 60 + minute!;
        if (entry.classType === 'sore') {
          if (startMinutes < 15 * 60 + 30) {
            violations.push(
              `Evening class ${entry.classId} (${entry.className}) starting too early at ${entry.timeSlot.startTime} (must be >= 15:30)`
            );
          } else {
            violations.push(
              `Evening class ${entry.classId} (${entry.className}) starting too late at ${entry.timeSlot.startTime} (must be < 21:00)`
            );
          }
        } else {
          violations.push(
            `Morning class ${entry.classId} (${entry.className}) starting too late at ${entry.timeSlot.startTime} (must be <= 15:30)`
          );
        }
      }
    }

    return violations;
  }

  private isValidClassTypeTime(startTime: string, classType: string): boolean {
    return isValidGenericClassTypeWindow(startTime, classType);
  }

  private shouldSkipClassTypeRule(entry: TimetableState['schedule'][number]): boolean {
    return isMagisterManagementRestrictedClass(entry.prodi);
  }
}
