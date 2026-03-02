/**
 * Unit Tests for RoomCapacity Hard Constraint
 * 
 * HC3: Room capacity must be sufficient for class participants
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { RoomCapacity } from '../../../../constraints/hard/RoomCapacity.js';
import { TimeCache, EndTimeCache, PrayerOverlapCache } from '../../../../utils/cache.js';
import type { ScheduleEntry, TimetableState, Room } from '../../../../types/index.js';

// Mock factory functions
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

describe('RoomCapacity', () => {
  let constraint: RoomCapacity;

  beforeEach(() => {
    constraint = new RoomCapacity();
    TimeCache.clear();
    EndTimeCache.clear();
    PrayerOverlapCache.clear();
  });

  describe('evaluate', () => {
    test('returns 1 when all rooms have sufficient capacity', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R101',
            participants: 35,
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns less than 1 when room is too small', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R101',
            participants: 50, // More than capacity!
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
      expect(result).toBeGreaterThan(0);
    });

    test('counts 1 violation per class with capacity issue', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R101',
            participants: 50, // Over capacity - counts as 1 violation
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const result = constraint.evaluate(state);
      // 1 violation: 1 / (1 + 1) = 0.5
      expect(result).toBe(0.5);
    });

    test('handles exact capacity match', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R101',
            participants: 40, // Exactly at capacity
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No violation
    });

    test('counts multiple classes with capacity issues', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            room: 'R101',
            participants: 50, // Over capacity - 1 violation
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            room: 'R102',
            participants: 45, // Over capacity - 1 violation
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
          createMockRoom({ Code: 'R102', Capacity: 30 }),
        ]
      );

      const result = constraint.evaluate(state);
      // 2 violations: 1 / (1 + 2) = 1/3 ≈ 0.333
      expect(result).toBeCloseTo(0.333, 2);
    });

    test('counts room not found as violation', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R999', // Room doesn't exist
            participants: 50,
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const result = constraint.evaluate(state);
      // Room not found = 1 violation: 1 / (1 + 1) = 0.5
      expect(result).toBe(0.5);
    });

    test('counts empty room as violation', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: '', // Empty room
            participants: 50,
          }),
        ],
        []
      );

      const result = constraint.evaluate(state);
      // Empty room = room not found = 1 violation: 1 / (1 + 1) = 0.5
      expect(result).toBe(0.5);
    });

    test('handles empty schedule', () => {
      const state = createMockState([], []);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles multiple violations correctly', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            room: 'R101',
            participants: 150, // Over capacity
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            room: 'R102',
            participants: 45, // Over capacity
          }),
          createMockScheduleEntry({
            classId: 'CS103',
            room: 'R999', // Room not found
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
          createMockRoom({ Code: 'R102', Capacity: 30 }),
        ]
      );

      const result = constraint.evaluate(state);
      // 3 violations: 1 / (1 + 3) = 0.25
      expect(result).toBe(0.25);
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R101',
            participants: 35,
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for capacity violation', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            room: 'R101',
            participants: 50,
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const description = constraint.describe(state);
      expect(description).toContain('CS101');
      expect(description).toContain('R101');
      expect(description).toContain('50');
      expect(description).toContain('40');
    });

    test('returns description for room not found', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            room: 'R999',
          }),
        ],
        []
      );

      const description = constraint.describe(state);
      expect(description).toContain('R999');
      expect(description).toContain('not found');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            room: 'R101',
            participants: 35,
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState(
        [
          createMockScheduleEntry({
            classId: 'CS101',
            room: 'R101',
            participants: 50,
          }),
          createMockScheduleEntry({
            classId: 'CS102',
            room: 'R102',
            participants: 45,
          }),
        ],
        [
          createMockRoom({ Code: 'R101', Capacity: 40 }),
          createMockRoom({ Code: 'R102', Capacity: 30 }),
        ]
      );

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('CS101');
      expect(violations[1]).toContain('CS102');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Room Capacity');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
