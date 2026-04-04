/**
 * Unit Tests for PrayerTimeOverlap Soft Constraint
 * 
 * SC5: Minimize overlap with prayer break windows (Weight: 12)
 * Graduated scoring without Friday-specific override
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { PrayerTimeOverlap } from '../../../../constraints/soft/PrayerTimeOverlap.js';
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

describe('PrayerTimeOverlap', () => {
  let constraint: PrayerTimeOverlap;

  beforeEach(() => {
    constraint = new PrayerTimeOverlap();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Prayer Time Overlap');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - No Overlap', () => {
    test('returns 1 for morning class', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for afternoon class after Ashar', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
          sks: 2,
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for evening class after Maghrib', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '19:00', endTime: '20:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Small Overlap', () => {
    test('returns score for Dzuhur overlap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '11:00', endTime: '12:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeGreaterThanOrEqual(0.5);
      expect(result).toBeLessThan(0.8);
    });

    test('returns high score for minimal Ashar overlap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '14:30', endTime: '16:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeGreaterThan(0.5);
    });

    test('returns high score for minimal Maghrib overlap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '17:00', endTime: '18:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeGreaterThan(0.5);
    });
  });

  describe('evaluate - Large Overlap', () => {
    test('returns lower score for large Dzuhur overlap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '11:00', endTime: '14:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(0.8);
      expect(result).toBeGreaterThanOrEqual(0.5);
    });

    test('returns minimum score for complete overlap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '11:40', endTime: '13:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5); // Minimum score
    });
  });

  describe('evaluate - Friday (Unified Rule)', () => {
    test('returns normal overlap scoring for Friday class through Dzuhur break', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '11:00', endTime: '13:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('returns normal overlap scoring for Friday class starting inside break', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '12:00', endTime: '14:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.7);
    });

    test('normal scoring for Friday outside prayer time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Friday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Multiple Classes', () => {
    test('calculates average for multiple classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, // No overlap
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Monday', startTime: '11:00', endTime: '12:30', period: 1 }, // Some overlap
        }),
      ]);

      const result = constraint.evaluate(state);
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

    test('handles class ending exactly at prayer start', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 1 },
          sks: 2,
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles class starting exactly at prayer end', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '12:30', endTime: '14:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('describe', () => {
    test('returns description', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('prayer');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no overlap', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for prayer overlaps', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Monday', startTime: '11:00', endTime: '13:00', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBeGreaterThanOrEqual(1);
      expect(violations[0]).toContain('CS101');
    });
  });
});
