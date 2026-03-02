/**
 * Unit Tests for NoRoomConflict Hard Constraint
 * 
 * HC2: No room can host two classes at the same time
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { NoRoomConflict } from '../../../../constraints/hard/NoRoomConflict.js';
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

describe('NoRoomConflict', () => {
  let constraint: NoRoomConflict;

  beforeEach(() => {
    constraint = new NoRoomConflict();
    TimeCache.clear();
    EndTimeCache.clear();
    PrayerOverlapCache.clear();
  });

  describe('evaluate', () => {
    test('returns 1 when no room conflicts exist', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R102', // Different room
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns less than 1 when room conflict exists', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R101', // Same room!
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
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R101', // Same room, same time
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // With 1 violation: 1 / (1 + 1) = 0.5
      expect(result).toBe(0.5);
    });

    test('ignores back-to-back classes (no overlap)', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          sks: 2,
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R101', // Same room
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
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
          sks: 2,
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R101', // Same room
          timeSlot: { day: 'Monday', startTime: '09:00', endTime: '10:30', period: 1 }, // Overlaps!
          sks: 2,
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBeLessThan(1); // Conflict exists
    });

    test('ignores conflicts on different days', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R101', // Same room
          timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 }, // Different day
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // No conflict
    });

    test('handles multiple conflicts in same room', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({
          classId: 'CS103',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const result = constraint.evaluate(state);
      // 3 classes all at same time in same room = 3 conflicts
      // Result: 1 / (1 + 3) = 0.25
      expect(result).toBe(0.25);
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
        createMockScheduleEntry({ room: 'R101' }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          room: 'R102',
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for single conflict', () => {
      const state = createMockState([
        createMockScheduleEntry({ 
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          room: 'R101', // Same room
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('R101');
      expect(description).toContain('CS101');
      expect(description).toContain('CS102');
      expect(description).toContain('Monday');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({ room: 'R101' }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          room: 'R102',
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState([
        createMockScheduleEntry({ 
          classId: 'CS101',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
        createMockScheduleEntry({ 
          classId: 'CS102',
          room: 'R101',
          timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations.length).toBe(1);
      expect(violations[0]).toContain('R101');
    });
  });

  describe('Constraint Properties', () => {
    test('has correct name', () => {
      expect(constraint.name).toBe('No Room Conflict');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
