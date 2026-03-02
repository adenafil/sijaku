/**
 * Unit Tests for ResearchDay Soft Constraint
 * 
 * SC8: Avoid scheduling on lecturer's research day (Weight: 12)
 * Binary with penalty: not on research day = 1.0, on research day = 0.3
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { ResearchDay } from '../../../../constraints/soft/ResearchDay.js';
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

describe('ResearchDay', () => {
  let constraint: ResearchDay;

  beforeEach(() => {
    constraint = new ResearchDay();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Research Day');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - No Conflict', () => {
    test('returns 1 when class is not on research day', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for multiple classes not on research days', () => {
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
            timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
          createMockLecturer({ Code: 'D002', Research_Day: 'Thursday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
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
          createMockLecturer({ Code: 'D001', Research_Day: 'wednesday' }), // lowercase
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Research Day Conflict', () => {
    test('returns penalty when class is on research day', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.3); // Heavy penalty
    });

    test('calculates average with penalty', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, // OK
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            timeSlot: { day: 'Thursday', startTime: '08:00', endTime: '09:30', period: 1 }, // Research day
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
          createMockLecturer({ Code: 'D002', Research_Day: 'Thursday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.65); // (1.0 + 0.3) / 2
    });

    test('all classes on research days get penalty', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            timeSlot: { day: 'Thursday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
          createMockLecturer({ Code: 'D002', Research_Day: 'Thursday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.3); // (0.3 + 0.3) / 2
    });
  });

  describe('evaluate - No Research Day Defined', () => {
    test('skips lecturers without research day', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: '' }), // No research day
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('skips lecturers with null research day', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: null as any }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles mix of lecturers with and without research days', () => {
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
            timeSlot: { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: '' }), // No research day
          createMockLecturer({ Code: 'D002', Research_Day: 'Wednesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.3); // Only D002 counts: (0.3) / 1
    });
  });

  describe('evaluate - Multiple Lecturers per Class', () => {
    test('checks all lecturers in a class', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            timeSlot: { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
          createMockLecturer({ Code: 'D002', Research_Day: 'Thursday' }), // Different day
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.65); // (0.3 + 1.0) / 2
    });

    test('all lecturers have class on their research day', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            timeSlot: { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
          createMockLecturer({ Code: 'D002', Research_Day: 'Wednesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.3); // (0.3 + 0.3) / 2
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
            lecturers: ['D999'], // Not in lecturers list
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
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
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, // OK
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            timeSlot: { day: 'Wednesday', startTime: '10:00', endTime: '11:30', period: 2 }, // Research day
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.65); // (1.0 + 0.3) / 2
    });

    test('handles all days of the week', () => {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      for (const day of days) {
        const state = createMockState(
          [
            createMockScheduleEntry({
              lecturers: ['D001'],
              timeSlot: { day: day as any, startTime: '08:00', endTime: '09:30', period: 1 },
            }),
          ],
          [
            createMockLecturer({ Code: 'D001', Research_Day: day }),
          ]
        );
        expect(constraint.evaluate(state)).toBe(0.3);
      }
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
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('research day');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no conflicts', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for research day conflicts', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Wednesday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            timeSlot: { day: 'Thursday', startTime: '08:00', endTime: '09:30', period: 1 },
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Research_Day: 'Wednesday' }),
          createMockLecturer({ Code: 'D002', Research_Day: 'Thursday' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('D001');
      expect(violations[0]).toContain('Wednesday');
      expect(violations[1]).toContain('D002');
      expect(violations[1]).toContain('Thursday');
    });
  });
});
