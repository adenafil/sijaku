/**
 * Unit Tests for TransitTime Soft Constraint
 * 
 * SC3: Sufficient transit time between classes (Weight: 15)
 * Min score approach: returns worst violation
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { TransitTime } from '../../../../constraints/soft/TransitTime.js';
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

describe('TransitTime', () => {
  let constraint: TransitTime;

  beforeEach(() => {
    constraint = new TransitTime();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Transit Time');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - Single Class', () => {
    test('returns 1 for single class', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for classes on different days', () => {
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
            timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Sufficient Transit Time', () => {
    test('returns 1 for back-to-back classes with 0 transit requirement', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 0 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 when gap exceeds transit time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for exact transit time match', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:50', endTime: '11:30', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Insufficient Transit Time', () => {
    test('returns reduced score when gap is less than required', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:45', endTime: '11:25', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      // Gap = 5 min, required = 10 min, score = 5/10 = 0.5
      expect(result).toBeLessThan(1);
      expect(result).toBeGreaterThan(0);
    });

    test('returns 0 when no gap between classes', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      // Gap = 0 min, required = 10 min, score = 0/10 = 0
      expect(result).toBe(0);
    });

    test('returns min score for worst violation', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:45', endTime: '11:25', period: 2 }, // 5 min gap
          }),
          createMockScheduleEntry({
            classId: 'CS103',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '13:00', endTime: '14:40', period: 3 }, // No gap to check
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      // Should return min score (0.5) not average
      expect(result).toBeLessThan(1);
    });
  });

  describe('evaluate - Multiple Lecturers', () => {
    test('checks transit time for each lecturer', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001', 'D002'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001', 'D002'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
          createMockLecturer({ Code: 'D002', Transit_Time: 5 }),
        ]
      );

      const result = constraint.evaluate(state);
      // D001: 0 gap, required 10 = 0 score
      // D002: 0 gap, required 5 = 0 score
      expect(result).toBe(0);
    });

    test('different lecturers with different gaps', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 },
          }),
          createMockScheduleEntry({
            classId: 'CS201',
            lecturers: ['D002'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS202',
            lecturers: ['D002'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
          createMockLecturer({ Code: 'D002', Transit_Time: 5 }),
        ]
      );

      const result = constraint.evaluate(state);
      // D001: 20 min gap, required 10 = 1.0
      // D002: 0 min gap, required 5 = 0
      // Min score = 0
      expect(result).toBe(0);
    });
  });

  describe('evaluate - No Transit Time Requirement', () => {
    test('skips lecturers without transit time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: undefined as any }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('skips lecturers with 0 transit time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 0 }),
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

    test('handles lecturer not found', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D999'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles overlapping classes', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:00', endTime: '10:40', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const result = constraint.evaluate(state);
      // Overlapping classes = negative gap = 0 score
      expect(result).toBe(0);
    });
  });

  describe('describe', () => {
    test('returns description', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('transit');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when sufficient transit time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for insufficient transit time', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            sks: 2,
            timeSlot: { day: 'Monday', startTime: '09:45', endTime: '11:25', period: 2 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Transit_Time: 10 }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations.length).toBeGreaterThanOrEqual(1);
      expect(violations[0]).toContain('D001');
    });
  });
});
