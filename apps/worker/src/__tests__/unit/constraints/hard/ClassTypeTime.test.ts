/**
 * Unit Tests for ClassTypeTime Hard Constraint
 * 
 * HC8: Class type must match time slot (morning/evening)
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { ClassTypeTime } from '../../../../constraints/hard/ClassTypeTime.js';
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

describe('ClassTypeTime', () => {
  let constraint: ClassTypeTime;

  beforeEach(() => {
    constraint = new ClassTypeTime();
  });

  describe('evaluate', () => {
    test('returns 1 for morning class at valid time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for evening class at valid time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects evening class starting too early', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects morning class starting too late', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects evening class starting too late (after 21:00)', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '21:00', endTime: '22:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('handles exact boundary times', () => {
      const state1 = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '15:00', endTime: '16:30', period: 1 },
        }),
      ]);

      const state2 = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:00', period: 1 },
        }),
      ]);

      const state3 = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '15:30', endTime: '18:00', period: 1 },
        }),
      ]);

      expect(constraint.evaluate(state1)).toBe(1);
      expect(constraint.evaluate(state2)).toBe(1);
      expect(constraint.evaluate(state3)).toBe(1);
    });

    test('handles multiple violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1 / 3);
    });

    test('ignores classType mismatch for Magister Manajemen classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'S2 Manajemen',
          classType: 'pagi',
          timeSlot: { day: 'Thursday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
      ]);

      expect(constraint.evaluate(state)).toBe(1);
      expect(constraint.describe(state)).toBeUndefined();
      expect(constraint.getViolations(state)).toEqual([]);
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
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('describes evening class starting too early', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('Evening class');
      expect(description).toContain('starting too early');
      expect(description).toContain('08:00');
      expect(description).toContain('15:30');
    });

    test('describes morning class starting too late', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('Morning class');
      expect(description).toContain('starting too late');
      expect(description).toContain('16:00');
      expect(description).toContain('15:30');
    });

    test('describes evening class starting too late', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '21:30', endTime: '23:00', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('Evening class');
      expect(description).toContain('starting too late');
      expect(description).toContain('21:00');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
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
      expect(constraint.name).toBe('Class Type Time Match');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
