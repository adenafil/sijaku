/**
 * Unit Tests for OverflowPenalty Soft Constraint
 * 
 * SC7: Proper room type assignment (Weight: 10)
 * Lab class in lab room = 1.0, Lab class not in lab = 0.3
 * Non-lab in regular room = 1.0, Non-lab in lab = 0.7
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { OverflowPenalty } from '../../../../constraints/soft/OverflowPenalty.js';
import type { ScheduleEntry, TimetableState, Room } from '../../../../types/index.js';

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

function createMockRoom(overrides: Partial<Room> = {}): Room {
  return {
    Code: 'R101',
    Name: 'Room 101',
    Type: 'Lecture Hall',
    Capacity: 40,
    ...overrides,
  };
}

function createMockState(schedule: ScheduleEntry[], rooms: Room[]): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms,
    lecturers: [],
  };
}

describe('OverflowPenalty', () => {
  let constraint: OverflowPenalty;

  beforeEach(() => {
    constraint = new OverflowPenalty();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Overflow Penalty');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - Non-Lab Classes', () => {
    test('returns 1 when non-lab class is in regular room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'CM-101', // Regular room from NON_LAB_ROOMS
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 0.7 when non-lab class is in lab room (overflow)', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'CM-206', // Lab room from LAB_ROOMS
            isOverflowToLab: true,
          }),
        ],
        [
          createMockRoom({ Code: 'CM-206', Type: 'Lab Multimedia' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.7);
    });

    test('detects overflow by room type', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'LAB1',
          }),
        ],
        [
          createMockRoom({ Code: 'LAB1', Type: 'Computer Lab' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.7);
    });
  });

  describe('evaluate - Lab Classes', () => {
    test('returns 1 when lab class is in lab room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: true,
            room: 'CM-206', // Lab room
          }),
        ],
        [
          createMockRoom({ Code: 'CM-206', Type: 'Lab Multimedia' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 0.3 when lab class is NOT in lab room (heavy penalty)', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: true,
            room: 'CM-101', // Regular room
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.3);
    });
  });

  describe('evaluate - Mixed Scenarios', () => {
    test('calculates average for mixed assignments', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            needsLab: false,
            room: 'CM-101', // Regular room = 1.0
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            needsLab: true,
            room: 'CM-206', // Lab room = 1.0
          }),
          createMockScheduleEntry({
            classId: 'CS103',
            needsLab: false,
            room: 'CM-207', // Lab room (overflow) = 0.7
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
          createMockRoom({ Code: 'CM-206', Type: 'Lab Multimedia' }),
          createMockRoom({ Code: 'CM-207', Type: 'Lab Multimedia' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBeCloseTo(0.9, 1); // (1.0 + 1.0 + 0.7) / 3
    });

    test('heavy penalty for lab class in regular room', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            needsLab: true,
            room: 'CM-101', // Regular room = 0.3
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            needsLab: false,
            room: 'CM-206', // Lab room = 0.7
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
          createMockRoom({ Code: 'CM-206', Type: 'Lab Multimedia' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // (0.3 + 0.7) / 2
    });

    test('all perfect assignments', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            needsLab: false,
            room: 'CM-101',
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            needsLab: true,
            room: 'CM-206',
          }),
          createMockScheduleEntry({
            classId: 'CS103',
            needsLab: false,
            room: 'B2-R1',
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
          createMockRoom({ Code: 'CM-206', Type: 'Lab Multimedia' }),
          createMockRoom({ Code: 'B2-R1', Type: 'Lecture Hall' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Room Detection', () => {
    test('detects lab room by LAB_ROOMS constant', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'CM-206', // In LAB_ROOMS list
          }),
        ],
        [
          createMockRoom({ Code: 'CM-206', Type: 'Some Type' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.7);
    });

    test('detects lab room by Type containing "lab"', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'LAB-X',
          }),
        ],
        [
          createMockRoom({ Code: 'LAB-X', Type: 'Computer Lab' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.7);
    });

    test('detects lab room by Type containing "Lab" (case insensitive)', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'LAB-X',
          }),
        ],
        [
          createMockRoom({ Code: 'LAB-X', Type: 'Multimedia Lab' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(0.7);
    });
  });

  describe('evaluate - Edge Cases', () => {
    test('handles empty schedule', () => {
      const state = createMockState([], []);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles room not found in state', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'R999', // Not in rooms list
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Type: 'Lecture Hall' }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // Assumes regular room if not found
    });

    test('handles empty room code', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: '',
          }),
        ],
        []
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });


  });

  describe('describe', () => {
    test('returns description', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'CM-101',
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('mismatch');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when all optimal', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            needsLab: false,
            room: 'CM-101',
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for suboptimal assignments', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            needsLab: true,
            room: 'CM-101',
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            needsLab: false,
            room: 'CM-206',
          }),
        ],
        [
          createMockRoom({ Code: 'CM-101', Type: 'Lecture Hall' }),
          createMockRoom({ Code: 'CM-206', Type: 'Lab Multimedia' }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('CS101');
      expect(violations[1]).toContain('CS102');
    });
  });
});
