/**
 * Unit Tests for MaxDailyPeriods Soft Constraint
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { MaxDailyPeriods } from '../../../../constraints/soft/MaxDailyPeriods.js';
import type { ScheduleEntry, TimetableState, Lecturer } from '../../../../types/index.js';

function createMockScheduleEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'CS101',
    className: 'Introduction to Programming',
    class: 'A',
    prodi: 'TI',
    lecturers: ['D001'],
    room: 'R101',
    timeSlot: {
      day: 'Monday',
      startTime: '08:00',
      endTime: '09:30',
      period: 1,
    },
    sks: 3,
    needsLab: false,
    participants: 35,
    classType: 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
    ...overrides,
  };
}

function createMockLecturer(overrides: Partial<Lecturer> = {}): Lecturer {
  return {
    'Prodi Code': 'TI',
    Code: 'D001',
    Name: 'Test Lecturer',
    Prefered_Time: '08.00 - 10.00 monday',
    Research_Day: 'Wednesday',
    Transit_Time: 10,
    Max_Daily_Periods: 6,
    Prefered_Room: 'R101',
    ...overrides,
  };
}

function createMockState(schedule: ScheduleEntry[], lecturers: Lecturer[]): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms: [],
    lecturers,
  };
}

describe('MaxDailyPeriods', () => {
  let constraint: MaxDailyPeriods;

  beforeEach(() => {
    constraint = new MaxDailyPeriods();
  });

  describe('evaluate', () => {
    test('returns 1 when lecturer is within the global 9-period limit', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 3,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 1 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 when lecturer is at the exact global limit', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 9,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 1 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 0 when a lecturer-day exceeds 9 periods', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 5,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 5,
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 99 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0);
    });

    test('ignores lecturer-specific Max_Daily_Periods values and uses the global limit', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 10,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 999 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0);
    });

    test('handles multiple lecturers per class', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            sks: 4,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
          createMockLecturer({ Code: 'D002', Max_Daily_Periods: 3 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns averaged score across lecturer-day groups', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 5,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 5,
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 },
          }),
          createMockScheduleEntry({
            classId: 'CS103',
            lecturers: ['D002'],
            sks: 3,
            timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
          createMockLecturer({ Code: 'D002', Max_Daily_Periods: 1 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('handles different days independently', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 9,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 9,
            timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 1 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles empty schedule', () => {
      const state = createMockState([], []);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles lecturer not found', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D999'],
            sks: 10,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0);
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 3,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('describes violation', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 10,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('D001');
      expect(description).toContain('exceeds preferred max daily periods');
      expect(description).toContain('Monday');
      expect(description).toContain('10');
      expect(description).toContain('9');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 3,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            sks: 10,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            sks: 10,
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Max_Daily_Periods: 6 }),
          createMockLecturer({ Code: 'D002', Max_Daily_Periods: 4 }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toHaveLength(2);
      expect(violations[0]).toContain('D001');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Max Daily Periods');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });
});
