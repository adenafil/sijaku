/**
 * Unit Tests for SaturdayRestriction Hard Constraint
 * 
 * HC9: Only Magister Manajemen can have classes on Saturday
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { SaturdayRestriction } from '../../../../constraints/hard/SaturdayRestriction.js';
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

describe('SaturdayRestriction', () => {
  let constraint: SaturdayRestriction;

  beforeEach(() => {
    constraint = new SaturdayRestriction();
  });

  describe('evaluate', () => {
    test('returns 1 for non-Saturday classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'SI',
          timeSlot: { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for Magister Manajemen on Saturday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'Magister Manajemen',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for magister manajemen (lowercase) on Saturday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'magister manajemen',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects violation for TI on Saturday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for SI on Saturday', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'SI',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('handles multiple violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'SI',
          timeSlot: { day: 'Saturday', startTime: '10:00', endTime: '11:30', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1 / 3);
    });

    test('handles mixed Saturday classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'Magister Manajemen',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI', // Not allowed
          timeSlot: { day: 'Saturday', startTime: '10:00', endTime: '11:30', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // 1 violation
    });

    test('handles empty schedule', () => {
      const state = createMockState([]);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles prodi containing magister manajemen text', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'Program Magister Manajemen UISI',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for violation', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('Only Magister Manajemen allowed on Saturday');
      expect(description).toContain('CS101');
      expect(description).toContain('TI');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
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
          prodi: 'TI',
          timeSlot: { day: 'Saturday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'SI',
          timeSlot: { day: 'Saturday', startTime: '10:00', endTime: '11:30', period: 2 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('TI');
      expect(violations[1]).toContain('SI');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Saturday Restriction');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
