/**
 * Unit Tests for PreferredRoom Soft Constraint
 * 
 * SC2: Lecturer's preferred room (Weight: 5)
 * Binary scoring: preferred room = 1.0, other room = 0.0
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { PreferredRoom } from '../../../../constraints/soft/PreferredRoom.js';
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

describe('PreferredRoom', () => {
  let constraint: PreferredRoom;

  beforeEach(() => {
    constraint = new PreferredRoom();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Preferred Room');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - Perfect Match', () => {
    test('returns 1 when class is in preferred room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for multiple classes all in preferred rooms', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            room: 'R101',
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            room: 'R102',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: 'R102' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('requires exact room code match', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'r101', // lowercase
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }), // uppercase
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0); // Strict equality, case sensitive
    });

    test('returns 1 when class is in any preferred room from CSV list', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'IF13IT23',
            lecturers: ['YIR'],
            room: 'CM-206',
          }),
        ],
        [
          createMockLecturer({
            Code: 'YIR',
            Prefered_Room: 'G5-Lab2, G5-Lab1, CM-206, CM-207, CM-LabVirtual',
          }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('trims CSV preferred rooms before matching', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'G5-Lab1',
          }),
        ],
        [
          createMockLecturer({
            Code: 'D001',
            Prefered_Room: ' G5-Lab2 ,  G5-Lab1 , CM-206 ',
          }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
      expect(constraint.getViolations(state)).toEqual([]);
    });

    test('ignores duplicate and empty preferred room tokens', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'CM-207',
          }),
        ],
        [
          createMockLecturer({
            Code: 'D001',
            Prefered_Room: 'CM-207, , CM-207,   ,G5-Lab2',
          }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Partial Match', () => {
    test('returns 0 when class is not in preferred room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'R102', // Different room
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0);
    });

    test('calculates average for mixed matches', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            room: 'R101', // Preferred
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            room: 'R103', // Not preferred
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: 'R102' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (1 + 0) / 2
    });

    test('calculates correct average for 3 lecturers with 1 match', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            room: 'R101', // Preferred
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            room: 'R201', // Not preferred
          }),
          createMockScheduleEntry({
            classId: 'CS103',
            lecturers: ['D003'],
            room: 'R301', // Not preferred
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: 'R102' }),
          createMockLecturer({ Code: 'D003', Prefered_Room: 'R103' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBeCloseTo(0.333, 2); // (1 + 0 + 0) / 3
    });
  });

  describe('evaluate - No Preferences', () => {
    test('skips lecturers without preferred room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: '' }), // No preference
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No entries to evaluate
    });

    test('skips lecturers with undefined preferred room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: undefined as any }),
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
            room: 'R101', // Preferred
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            room: 'R102', // No preference to check
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: '' }), // No preference
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // Only D001 counts, and it's a match
    });
  });

  describe('evaluate - Multiple Lecturers per Class', () => {
    test('checks all lecturers in a class', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            room: 'R101', // Matches D001, not D002
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: 'R102' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (1 + 0) / 2
    });

    test('all lecturers prefer the same room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001', 'D002'],
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: 'R101' }),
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
            lecturers: ['D999'], // Not in lecturers list
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // Skipped, no preference to check
    });

    test('handles multiple classes for same lecturer', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            room: 'R101', // Preferred
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D001'],
            room: 'R102', // Not preferred
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (1 + 0) / 2
    });
  });

  describe('describe', () => {
    test('returns generic description', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('preferred room');
    });

    test('describe always returns description', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            room: 'R102',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('preferred room');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when all in preferred rooms', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            lecturers: ['D001'],
            room: 'R101',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for room mismatches', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            lecturers: ['D001'],
            room: 'R102',
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            lecturers: ['D002'],
            room: 'R202',
          }),
        ],
        [
          createMockLecturer({ Code: 'D001', Prefered_Room: 'R101' }),
          createMockLecturer({ Code: 'D002', Prefered_Room: 'R201' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('D001');
      expect(violations[1]).toContain('D002');
    });

    test('returns violation when assigned room is not in preferred room CSV list', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'IF13KS13',
            lecturers: ['YIR'],
            room: 'G2-R2',
          }),
        ],
        [
          createMockLecturer({
            Code: 'YIR',
            Prefered_Room: 'G5-Lab2, G5-Lab1, CM-206, CM-207, CM-LabVirtual',
          }),
        ]
      );

      const result = constraint.evaluate(state);
      const violations = constraint.getViolations(state);

      expect(result).toBe(0);
      expect(violations).toHaveLength(1);
      expect(violations[0]).toContain('G2-R2');
      expect(violations[0]).toContain('G5-Lab2, G5-Lab1, CM-206, CM-207, CM-LabVirtual');
    });
  });
});
