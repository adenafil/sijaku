/**
 * Unit Tests for PreferredTime Soft Constraint
 * 
 * SC1: Lecturer's preferred time slots (Weight: 10)
 * Binary scoring: in preferred time = 1.0, outside = 0.0
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import {
  PreferredTime,
  clearPreferredTimeCache,
  getPreferredTimeCacheStats,
} from '../../../../constraints/soft/PreferredTime.js';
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

describe('PreferredTime', () => {
  let constraint: PreferredTime;

  beforeEach(() => {
    clearPreferredTimeCache();
    constraint = new PreferredTime();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Preferred Time');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });

    test('can clear preferred time cache', () => {
      const state = createMockState(
        [createMockScheduleEntry()],
        [createMockLecturer({ Prefered_Time: '08.00 - 10.00 monday' })]
      );

      constraint.evaluate(state);
      expect(getPreferredTimeCacheStats().size).toBe(1);

      clearPreferredTimeCache();
      expect(getPreferredTimeCacheStats().size).toBe(0);
    });
  });

  describe('evaluate - Simple Preferred Time', () => {
    test('returns 1 when class is in preferred time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 0 when class is outside preferred time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '13:00', endTime: '14:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0);
    });

    test('returns 0 when class is on different day', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0);
    });
  });

  describe('evaluate - Multiple Time Slots', () => {
    test('matches second time slot', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Tuesday', startTime: '13:00', endTime: '14:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday, 13.00 - 15.00 tuesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('calculates average for multiple lecturers', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            timeSlot: { day: 'Tuesday', startTime: '13:00', endTime: '14:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
          createMockLecturer({ Code: 'D002', Prefered_Time: '08.00 - 10.00 tuesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (1 + 0) / 2
    });
  });

  describe('evaluate - No Preferred Time', () => {
    test('skips lecturers without preferred time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('skips lecturers with null preferred time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: null as any }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles mix of lecturers with and without preferences', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
          createMockLecturer({ Code: 'D002', Prefered_Time: '' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // Only D001 counts and it's a match
    });
  });

  describe('evaluate - Multiple Lecturers per Class', () => {
    test('checks all lecturers in a class', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
          createMockLecturer({ Code: 'D002', Prefered_Time: '13.00 - 15.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (1 + 0) / 2
    });

    test('all lecturers prefer the same time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
          createMockLecturer({ Code: 'D002', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Edge Cases', () => {
    test('handles empty schedule', () => {
      const state = createMockState([], []);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles lecturer not found in state', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D999'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles multiple classes for same lecturer', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '13:00', endTime: '14:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (1 + 0) / 2
    });

    test('handles case insensitive day matching', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 MONDAY' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('describe', () => {
    test('returns description', () => {
      const description = constraint.describe();
      expect(description).toContain('preferred time');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when all in preferred times', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for time mismatches', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '13:00', endTime: '14:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Time: '08.00 - 10.00 monday' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(1);
      expect(violations[0]).toContain('D001');
    });
  });
});
