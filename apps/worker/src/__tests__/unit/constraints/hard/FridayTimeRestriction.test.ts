/**
 * Unit Tests for FridayTimeRestriction Hard Constraint
 * 
 * HC10: Friday time restrictions - Classes cannot start at prohibited times
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { FridayTimeRestriction } from '../../../../constraints/hard/FridayTimeRestriction.js';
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

describe.skip('FridayTimeRestriction (legacy disabled constraint)', () => {
  let constraint: FridayTimeRestriction;

  beforeEach(() => {
    constraint = new FridayTimeRestriction();
  });

  describe('evaluate', () => {
    test('returns 1 for non-Friday classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '11:00', endTime: '12:30', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Tuesday', startTime: '13:00', endTime: '14:30', period: 4 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for Friday class at valid time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Friday', startTime: '13:20', endTime: '14:50', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects violation for 11:00 start on Friday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '12:30', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for 12:00 start on Friday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '12:00', endTime: '13:30', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for 13:00 start on Friday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '13:00', endTime: '14:30', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for 11:40 start on Friday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '11:40', endTime: '13:10', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for 12:30 start on Friday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '12:30', endTime: '14:00', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('handles multiple violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '12:30', period: 2 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Friday', startTime: '12:00', endTime: '13:30', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          timeSlot: { day: 'Friday', startTime: '13:00', endTime: '14:30', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1 / 4);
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
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '12:30', period: 2 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('CS101');
      expect(description).toContain('11:00');
      expect(description).toContain('Friday');
      expect(description).toContain('prohibited');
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
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '12:30', period: 2 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Friday', startTime: '13:00', endTime: '14:30', period: 3 },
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
      expect(constraint.name).toBe('Friday Time Restriction');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
