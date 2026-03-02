/**
 * Unit Tests for Compactness Soft Constraint
 * 
 * SC4: Compact schedules with minimal gaps (Weight: 8)
 * Graduated scoring: gap <= 60 min = 1.0, gap > 60 min decreases linearly
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { Compactness } from '../../../../constraints/soft/Compactness.js';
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

describe('Compactness', () => {
  let constraint: Compactness;

  beforeEach(() => {
    constraint = new Compactness();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Compactness');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - Single Class (No Gaps)', () => {
    test('returns 1 for single class', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for multiple single classes on different days', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Optimal Gap (<= 60 min)', () => {
    test('returns 1 for back-to-back classes (0 min gap)', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for 30 min gap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '10:10', endTime: '11:50', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for exactly 60 min gap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '10:40', endTime: '12:20', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Suboptimal Gap (> 60 min)', () => {
    test('returns decreased score for 90 min gap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '11:10', endTime: '12:50', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // Gap = 90 min, formula: 1 - (90 - 60) / 180 = 1 - 30/180 = 0.833
      expect(result).toBeGreaterThan(0.8);
      expect(result).toBeLessThan(0.9);
    });

    test('returns lower score for 120 min gap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '11:40', endTime: '13:20', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // Gap = 120 min, formula: 1 - (120 - 60) / 180 = 1 - 60/180 = 0.667
      expect(result).toBeGreaterThan(0.6);
      expect(result).toBeLessThan(0.7);
    });

    test('returns very low score for 180 min gap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '12:40', endTime: '14:20', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // Gap = 180 min, formula: 1 - (180 - 60) / 180 = 1 - 120/180 = 0.333
      expect(result).toBeGreaterThan(0.3);
      expect(result).toBeLessThan(0.4);
    });

    test('returns 0 for 240+ min gap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '14:00', endTime: '15:40', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // Gap = 260 min (4+ hours), should be 0
      expect(result).toBe(0);
    });
  });

  describe('evaluate - Multiple Prodi', () => {
    test('calculates compactness per prodi', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
        }),
        createMockScheduleEntry({
          classId: 'CS201',
          prodi: 'SI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '13:00', endTime: '14:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS202',
          prodi: 'SI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:40', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // TI: perfect (0 gap), SI: large gap (140 min)
      // Should be average of both prodi scores
      expect(result).toBeGreaterThan(0.5);
      expect(result).toBeLessThan(1);
    });
  });

  describe('evaluate - Edge Cases', () => {
    test('handles empty schedule', () => {
      const state = createMockState([]);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles single class per prodi', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles classes on different days separately', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          timeSlot: { day: 'Tuesday', startTime: '14:00', endTime: '15:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // Different days, no gap to calculate
    });
  });

  describe('describe', () => {
    test('returns description', () => {
      const state = createMockState([
        createMockScheduleEntry({
          prodi: 'TI',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('gaps');
    });
  });

  describe('getViolations', () => {
    test('returns empty array for compact schedule', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for large gaps', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '14:00', endTime: '15:40', period: 2 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBeGreaterThanOrEqual(1);
    });
  });
});
