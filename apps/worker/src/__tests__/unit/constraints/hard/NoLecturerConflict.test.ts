/**
 * Unit Tests for NoLecturerConflict Hard Constraint
 * 
 * HC1: No lecturer can teach two classes at the same time
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { NoLecturerConflict } from '../../../../constraints/hard/NoLecturerConflict.js';
import { TimeCache, EndTimeCache, PrayerOverlapCache } from '../../../../utils/cache.js';
import type { ScheduleEntry, TimetableState } from '../../../../types/index.js';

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

function createMockState(schedule: ScheduleEntry[]): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms: [],
    lecturers: [],
  };
}

describe('NoLecturerConflict', () => {
  let constraint: NoLecturerConflict;

  beforeEach(() => {
    constraint = new NoLecturerConflict();
    TimeCache.clear();
    EndTimeCache.clear();
    PrayerOverlapCache.clear();
  });

  describe('evaluate', () => {
    test('returns 1 when no lecturer conflicts exist', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D002'], // Different lecturer
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns less than 1 when lecturer conflict exists', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D001'], // Same lecturer!
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
      expect(result).toBeGreaterThan(0);
    });

    test('calculates correct violation count for single conflict', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D001'], // Same lecturer, same time
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // With 1 violation: 1 / (1 + 1) = 0.5
      expect(result).toBe(0.5);
    });

    test('calculates correct violation count for multiple conflicts', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D001'], // Conflict with CS101
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          lecturers: ['D001'], // Also conflict with CS101 and CS102
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // 3 classes all at same time = 3 conflicts (1-2, 1-3, 2-3)
      // Result: 1 / (1 + 3) = 0.25
      expect(result).toBe(0.25);
    });

    test('ignores back-to-back classes (no overlap)', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          sks: 2,
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D001'], // Same lecturer
          timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:10', period: 2 }, // Starts right after
          sks: 2,
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No conflict
    });

    test('detects overlapping time ranges', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          sks: 2,
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D001'], // Same lecturer
          timeSlot: { day: 'Monday', startTime: '09:00', endTime: '10:30', period: 1 }, // Overlaps!
          sks: 2,
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1); // Conflict exists
    });

    test('handles multiple lecturers per class', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001', 'D002'], // Multiple lecturers
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D002'], // Shares D002 with CS101
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1); // Conflict on D002
    });

    test('ignores conflicts on different days', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          lecturers: ['D001'], // Same lecturer
          timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 }, // Different day
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No conflict
    });

    test('handles empty schedule', () => {
      const state = createMockState([]);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles single entry', () => {
      const state = createMockState([
        createMockScheduleEntry(),
      ]);
      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({ lecturers: ['D001'] }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          lecturers: ['D002'],
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for single conflict', () => {
      const state = createMockState([
        createMockScheduleEntry({ 
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          lecturers: ['D001'], // Same lecturer
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('D001');
      expect(description).toContain('CS101');
      expect(description).toContain('CS102');
      expect(description).toContain('Monday');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({ lecturers: ['D001'] }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          lecturers: ['D002'],
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState([
        createMockScheduleEntry({ 
          classId: 'CS101',
          lecturers: ['D001'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          lecturers: ['D001'], // Conflict with CS101
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS103',
          lecturers: ['D001'], // Conflict with CS101 and CS102
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(3); // 3 pairs
      expect(violations[0]).toContain('D001');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('No Lecturer Conflict');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
