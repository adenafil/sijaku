/**
 * Unit Tests for ExclusiveRoom Hard Constraint
 * 
 * HC12: Exclusive room constraint - Certain rooms reserved for specific courses
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { ExclusiveRoom } from '../../../../constraints/hard/ExclusiveRoom.js';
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

describe('ExclusiveRoom', () => {
  let constraint: ExclusiveRoom;

  beforeEach(() => {
    constraint = new ExclusiveRoom();
  });

  describe('evaluate', () => {
    test('returns 1 for regular rooms (no exclusive restriction)', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'R101',
          className: 'Any Course',
          prodi: 'TI',
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'CM-101',
          className: 'Another Course',
          prodi: 'SI',
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for exclusive room with matching course', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'G5-LabAudioVisual',
          className: 'Fotografi Dasar',
          prodi: 'DESAIN KOMUNIKASI VISUAL',
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('returns 1 for exclusive room with matching course (case insensitive)', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'G5-LabAudioVisual',
          className: 'fotografi dasar',
          prodi: 'desain komunikasi visual',
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1);
    });

    test('detects violation for exclusive room with wrong course', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'G5-LabAudioVisual',
          className: 'Introduction to Programming',
          prodi: 'TI',
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('detects violation for exclusive room with wrong prodi', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'G5-LabAudioVisual',
          className: 'Fotografi Dasar',
          prodi: 'TI', // Wrong prodi
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(0.5);
    });

    test('handles multiple exclusive room violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'G5-LabAudioVisual',
          className: 'Wrong Course 1',
          prodi: 'TI',
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'G5-LabAudioVisual',
          className: 'Wrong Course 2',
          prodi: 'SI',
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1 / 3);
    });

    test('handles mix of valid and invalid exclusive room usage', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'G5-LabAudioVisual',
          className: 'Fotografi Dasar',
          prodi: 'DESAIN KOMUNIKASI VISUAL',
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'G5-LabAudioVisual',
          className: 'Wrong Course',
          prodi: 'TI',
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

    test('handles empty room code', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: '',
          className: 'Any Course',
          prodi: 'TI',
        }),
      ]);

      const result = constraint.evaluate(state);
      expect(result).toBe(1); // Empty room is not exclusive
    });
  });

  describe('describe', () => {
    test('returns undefined when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'G5-LabAudioVisual',
          className: 'Fotografi Dasar',
          prodi: 'DESAIN KOMUNIKASI VISUAL',
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toBeUndefined();
    });

    test('returns description for violation', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'G5-LabAudioVisual',
          className: 'Introduction to Programming',
          prodi: 'TI',
        }),
      ]);

      const description = constraint.describe(state);
      expect(description).toContain('G5-LabAudioVisual');
      expect(description).toContain('exclusive');
      expect(description).toContain('CS101');
      expect(description).toContain('Introduction to Programming');
    });
  });

  describe('getViolations', () => {
    test('returns empty array when no violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          room: 'G5-LabAudioVisual',
          className: 'Fotografi Dasar',
          prodi: 'DESAIN KOMUNIKASI VISUAL',
        }),
      ]);

      const violations = constraint.getViolations(state);
      expect(violations).toEqual([]);
    });

    test('returns all violations', () => {
      const state = createMockState([
        createMockScheduleEntry({
          classId: 'CS101',
          room: 'G5-LabAudioVisual',
          className: 'Wrong Course 1',
          prodi: 'TI',
        }),
        createMockScheduleEntry({
          classId: 'CS102',
          room: 'G5-LabAudioVisual',
          className: 'Wrong Course 2',
          prodi: 'SI',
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
      expect(constraint.name).toBe('Exclusive Room');
    });

    test('has correct type', () => {
      expect(constraint.type).toBe('hard');
    });
  });
});
