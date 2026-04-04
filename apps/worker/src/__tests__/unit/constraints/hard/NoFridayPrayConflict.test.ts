/**
 * Unit Tests for NoFridayPrayConflict Hard Constraint
 * 
 * HC4: Classes cannot overlap with Friday prayer time (11:40 - 13:10)
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { NoFridayPrayConflict } from '../../../../constraints/hard/NoFridayPrayConflit.js';
import type { ScheduleEntry, TimetableState } from '../../../../types/index.js';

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

function createMockState(schedule: ScheduleEntry[]): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms: [],
    lecturers: [],
  };
}

describe.skip('NoFridayPrayConflict (legacy disabled constraint)', () => {
  let constraint: NoFridayPrayConflict;

  beforeEach(() => {
    constraint = new NoFridayPrayConflict();
  });

  describe('evaluate', () => {
    test('returns 1 for non-Friday classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '11:00', endTime: '13:20', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for Friday class before prayer time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for Friday class after prayer time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '13:20', endTime: '14:50', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects class overlapping with prayer time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '13:20', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
      expect(result).toBe(0.5);
    });

    test('detects class ending exactly at prayer start', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '09:00', endTime: '11:40', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
    });

    test('no violation for class starting exactly at prayer end', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '13:10', endTime: '14:40', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No violation - starts exactly at prayer end
    });

    test('handles multiple violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '13:20', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Friday', startTime: '12:00', endTime: '14:00', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1 / 3);
    });

    test('handles empty schedule', () => {
      const state = createMockState([]);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for violation', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '13:20', period: 3 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('CS101');
      expect(description).toContain('Friday prayer time');
      expect(description).toContain('11:40-13:10');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '13:20', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Friday', startTime: '12:00', endTime: '14:00', period: 2 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('CS101');
      expect(violations[1]).toContain('CS102');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('No Friday Pray Conflict');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
