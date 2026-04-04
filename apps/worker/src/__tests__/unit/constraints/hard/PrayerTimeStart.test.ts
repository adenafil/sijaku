/**
 * Unit Tests for PrayerTimeStart Hard Constraint
 * 
 * HC11: Classes cannot start during prayer time
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { PrayerTimeStart } from '../../../../constraints/hard/PrayerTimeStart.js';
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

describe('PrayerTimeStart', () => {
  let constraint: PrayerTimeStart;

  beforeEach(() => {
    constraint = new PrayerTimeStart();
  });

  describe('evaluate', () => {
    test('returns 1 for classes outside prayer times', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Monday', startTime: '16:00', endTime: '17:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects violation when starting exactly at break start time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '11:40', endTime: '13:10', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Monday', startTime: '15:00', endTime: '16:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          timeSlot: { day: 'Monday', startTime: '18:00', endTime: '19:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
      expect(result).toBe(1 / 4);
    });

    test('returns 1 when starting exactly at prayer end time', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '12:30', endTime: '14:00', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:00', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects violation for starting during Dzuhur', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '12:00', endTime: '13:30', period: 3 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for starting during Ashar', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '15:15', endTime: '16:45', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for starting during Maghrib', () => {
      const state = createMockState([
        createMockScheduleEntry({
          timeSlot: { day: 'Monday', startTime: '18:15', endTime: '19:45', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for various times during prayer', () => {
      // Test various times during Dzuhur (11:40-12:30)
      const dzuhurTimes = ['11:41', '11:50', '12:00', '12:15', '12:29'];
      for (const time of dzuhurTimes) {
        const state = createMockState([
          createMockScheduleEntry({
            timeSlot: { day: 'Monday', startTime: time, endTime: '13:00', period: 1 },
          }),
        ]);
        expect(constraint.evaluate(state)).toBeLessThan(1);
      }
    });

    test('handles multiple violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          timeSlot: { day: 'Monday', startTime: '12:00', endTime: '13:30', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Monday', startTime: '15:15', endTime: '16:45', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          timeSlot: { day: 'Monday', startTime: '18:15', endTime: '19:45', period: 1 },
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

    test('works for any day of week', () => {
      const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      for (const day of days) {
        const state = createMockState([
          createMockScheduleEntry({
            timeSlot: { day: day as any, startTime: '12:00', endTime: '13:30', period: 3 },
          }),
        ]);
        expect(constraint.evaluate(state)).toBeLessThan(1);
      }
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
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
          timeSlot: { day: 'Monday', startTime: '12:00', endTime: '13:30', period: 3 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('CS101');
      expect(description).toContain('12:00');
      expect(description).toContain('prayer time');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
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
          timeSlot: { day: 'Monday', startTime: '12:00', endTime: '13:30', period: 3 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          timeSlot: { day: 'Monday', startTime: '15:15', endTime: '16:45', period: 1 },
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
      expect(constraint.name).toBe('No Prayer Time Start');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
