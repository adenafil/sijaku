/**
 * Unit Tests for NoProdiConflict Hard Constraint
 * 
 * HC5: No two classes from the same program can be scheduled at the same time
 * (for overlapping class sections like A, AB, B)
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { NoProdiConflict } from '../../../../constraints/hard/NoProdiConflict.js';
import { TimeCache, EndTimeCache, PrayerOverlapCache } from '../../../../utils/cache.js';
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

describe('NoProdiConflict', () => {
  let constraint: NoProdiConflict;

  beforeEach(() => {
    constraint = new NoProdiConflict();
    TimeCache.clear();
    EndTimeCache.clear();
    PrayerOverlapCache.clear();
  });

  test('exposes a stable constraint key for targeted repair operators', () => {
    expect(constraint.key).toBe('no_prodi_conflict');
  });

  describe('evaluate', () => {
    test('returns 1 when no prodi conflicts exist', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'SI', // Different prodi
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 when same prodi but different days', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 when same prodi, same time, but different non-overlapping classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          class: 'B', // Different class section
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects conflict when same prodi and same class', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          class: 'A', // Same class
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
    });

    test('detects conflict with comma-separated classes', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'MR-3A,MR-5A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          class: 'MR-3A', // Overlaps with first class
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1);
    });

    test('counts a shared multi-prodi conflict pair only once', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: ['TI', 'SI'],
          class: ['A', 'AB'],
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: ['SI', 'TI'],
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      expect(constraint.evaluate(state)).toBe(0.5);
      expect(constraint.getViolations(state)).toHaveLength(1);
    });

    test('ignores back-to-back classes with overlapping sections', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:40', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          class: 'AB', // Overlaps with A
          sks: 2,
          timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:20', period: 2 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('handles multiple conflicts', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          prodi: 'TI',
          class: 'AB', // Conflict with CS101
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          prodi: 'TI',
          class: 'A', // Conflict with CS101 and CS102
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // 3 classes with overlapping sections = 3 conflicts (A-AB, A-A, AB-A)
      expect(result).toBeLessThan(1);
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
        createMockScheduleEntry({ prodi: 'TI', class: 'A' }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          prodi: 'SI',
          class: 'A',
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for conflict', () => {
      const state = createMockState([
        createMockScheduleEntry({ 
          classId: 'CS101',
          prodi: 'TI',
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          prodi: 'TI',
          class: 'A', // Same class
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('TI');
      expect(description).toContain('CS101');
      expect(description).toContain('CS102');
      expect(description).toContain('Monday');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({ prodi: 'TI', class: 'A' }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          prodi: 'SI',
          class: 'A',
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
          class: 'A',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          prodi: 'TI',
          class: 'A', // Same class
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBeGreaterThanOrEqual(1);
      expect(violations[0]).toContain('TI');
      expect(violations[0]).toContain('CS101');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('No Prodi Conflict');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
