/**
 * Unit Tests for EveningClassPriority Soft Constraint
 * 
 * SC6: Evening classes at optimal times (Weight: 7)
 * Tiered scoring: 18:30=1.0, 18:00-18:30=0.85, 15:30-18:00=0.8, >=19:30=0.1
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { EveningClassPriority } from '../../../../constraints/soft/EveningClassPriority.js';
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

describe('EveningClassPriority', () => {
  let constraint: EveningClassPriority;

  beforeEach(() => {
    constraint = new EveningClassPriority();
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('Evening Class Priority');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('soft');
    });
  });

  describe('evaluate - Morning Classes (Skipped)', () => {
    test('skips morning classes entirely', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No evening classes to evaluate
    });

    test('skips all morning classes even if many', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Optimal Time (18:30)', () => {
    test('returns 1 for evening class at 18:30', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('multiple classes at optimal time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'sore',
          timeSlot: { day: 'Tuesday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('evaluate - Good Tier (18:00-18:30)', () => {
    test('returns 0.85 for class at 18:00', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:00', endTime: '19:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.85);
    });

    test('returns 0.85 for class at 18:15', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:15', endTime: '19:45', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.85);
    });
  });

  describe('evaluate - Acceptable Early Tier (15:30-18:00)', () => {
    test('returns 0.8 for class at 15:30', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.8);
    });

    test('returns 0.8 for class at 16:00', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.8);
    });

    test('returns 0.8 for class at 17:30', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '17:30', endTime: '19:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.8);
    });
  });

  describe('evaluate - Too Late Tier (>=19:30)', () => {
    test('returns 0.1 for class at 19:30', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '19:30', endTime: '21:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.1);
    });

    test('returns 0.1 for class at 20:00', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '20:00', endTime: '21:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.1);
    });

    test('returns 0.1 for class at 21:30', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '21:30', endTime: '23:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.1);
    });
  });

  describe('evaluate - Other Times', () => {
    test('returns 0.1 for early evening class', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '14:00', endTime: '15:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.1);
    });

    test('returns 0.1 for very late evening class', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '23:00', endTime: '00:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.1);
    });
  });

  describe('evaluate - Mixed Scenarios', () => {
    test('calculates average for multiple evening classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 }, // 1.0
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'sore',
          timeSlot: { day: 'Tuesday', startTime: '18:00', endTime: '19:30', period: 1 }, // 0.85
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          classType: 'sore',
          timeSlot: { day: 'Wednesday', startTime: '16:00', endTime: '17:30', period: 1 }, // 0.8
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeCloseTo(0.883, 2); // (1.0 + 0.85 + 0.8) / 3
    });

    test('handles mix of morning and evening classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 }, // Skipped
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 }, // 1.0
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          classType: 'sore',
          timeSlot: { day: 'Tuesday', startTime: '19:30', endTime: '21:00', period: 1 }, // 0.1
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.55); // (1.0 + 0.1) / 2
    });

    test('all evening classes with penalties', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 }, // 0.8
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'sore',
          timeSlot: { day: 'Tuesday', startTime: '19:30', endTime: '21:00', period: 1 }, // 0.1
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.45); // (0.8 + 0.1) / 2
    });
  });

  describe('evaluate - Edge Cases', () => {
    test('handles empty schedule', () => {
      const state = createMockState([]);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles schedule with only morning classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'pagi',
          timeSlot: { day: 'Tuesday', startTime: '10:00', endTime: '11:30', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles boundary at 15:30 exactly', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.8);
    });

    test('handles boundary at 19:30 exactly', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '19:30', endTime: '21:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.1);
    });
  });

  describe('describe', () => {
    test('returns description', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('optimal time');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when all at optimal times', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns violations for suboptimal times', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'sore',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'sore',
          timeSlot: { day: 'Tuesday', startTime: '20:00', endTime: '21:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(2);
      expect(violations[0]).toContain('CS101');
      expect(violations[1]).toContain('CS102');
    });

    test('skips morning classes in violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          classType: 'pagi',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          classType: 'sore',
          timeSlot: { day: 'Tuesday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(1);
      expect(violations[0]).toContain('CS102');
    });
  });
});
