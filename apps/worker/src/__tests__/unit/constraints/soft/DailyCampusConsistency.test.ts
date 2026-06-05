import { beforeEach, describe, expect, test } from 'bun:test';
import { DailyCampusConsistency } from '../../../../constraints/soft/DailyCampusConsistency.js';
import type { Lecturer, Room, ScheduleEntry, TimetableState } from '../../../../types/index.js';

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

function createMockRoom(overrides: Partial<Room> = {}): Room {
  return {
    Code: 'R101',
    Name: 'Test Room',
    Type: 'Lecture Hall',
    Capacity: 40,
    Location: 'A',
    ...overrides,
  };
}

function createMockLecturer(overrides: Partial<Lecturer> = {}): Lecturer {
  return {
    'Prodi Code': 'TI',
    Code: 'D001',
    Name: 'Test Lecturer',
    Prefered_Time: '',
    Research_Day: '',
    Transit_Time: 10,
    Max_Daily_Periods: 6,
    Prefered_Room: '',
    ...overrides,
  };
}

function createMockState(schedule: ScheduleEntry[], rooms: Room[], lecturers: Lecturer[]): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms,
    lecturers,
  };
}

describe('DailyCampusConsistency', () => {
  let constraint: DailyCampusConsistency;

  beforeEach(() => {
    constraint = new DailyCampusConsistency();
  });

  test('has correct metadata', () => {
    expect(constraint.name).toBe('Daily Campus Consistency');
    expect(constraint.type).toBe('soft');
  });

  test('returns 1 when all classes stay on the anchor campus', () => {
    const state = createMockState(
      [
        createMockScheduleEntry({ classId: 'CS101', room: 'R101' }),
        createMockScheduleEntry({ classId: 'CS102', room: 'R102', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 } }),
      ],
      [
        createMockRoom({ Code: 'R101', Location: 'A' }),
        createMockRoom({ Code: 'R102', Location: 'A' }),
      ],
      [createMockLecturer()],
    );

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });

  test('returns partial score when a later class switches campus', () => {
    const state = createMockState(
      [
        createMockScheduleEntry({ classId: 'CS101', room: 'R101' }),
        createMockScheduleEntry({ classId: 'CS102', room: 'R201', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 } }),
        createMockScheduleEntry({ classId: 'CS103', room: 'R102', timeSlot: { day: 'Monday', startTime: '13:00', endTime: '14:30', period: 3 } }),
      ],
      [
        createMockRoom({ Code: 'R101', Location: 'A' }),
        createMockRoom({ Code: 'R102', Location: 'A' }),
        createMockRoom({ Code: 'R201', Location: 'B' }),
      ],
      [createMockLecturer()],
    );

    expect(constraint.evaluate(state)).toBe(0.5);
    expect(constraint.getViolations(state)).toHaveLength(1);
    expect(constraint.getViolations(state)[0]).toContain('campus B');
  });

  test('does not compare classes across different days', () => {
    const state = createMockState(
      [
        createMockScheduleEntry({ classId: 'CS101', room: 'R101', timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 } }),
        createMockScheduleEntry({ classId: 'CS102', room: 'R201', timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 } }),
      ],
      [
        createMockRoom({ Code: 'R101', Location: 'A' }),
        createMockRoom({ Code: 'R201', Location: 'B' }),
      ],
      [createMockLecturer()],
    );

    expect(constraint.evaluate(state)).toBe(1);
  });

  test('returns 1 for a single eligible class in a day', () => {
    const state = createMockState(
      [createMockScheduleEntry({ classId: 'CS101', room: 'R101' })],
      [createMockRoom({ Code: 'R101', Location: 'A' })],
      [createMockLecturer()],
    );

    expect(constraint.evaluate(state)).toBe(1);
  });

  test('evaluates team-taught classes for each lecturer independently', () => {
    const state = createMockState(
      [
        createMockScheduleEntry({ classId: 'CS101', lecturers: ['D001', 'D002'], room: 'R101' }),
        createMockScheduleEntry({ classId: 'CS102', lecturers: ['D001', 'D002'], room: 'R201', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 } }),
      ],
      [
        createMockRoom({ Code: 'R101', Location: 'A' }),
        createMockRoom({ Code: 'R201', Location: 'B' }),
      ],
      [
        createMockLecturer({ Code: 'D001' }),
        createMockLecturer({ Code: 'D002' }),
      ],
    );

    expect(constraint.evaluate(state)).toBe(0);
    expect(constraint.getViolations(state)).toHaveLength(2);
  });

  test('skips rooms without location instead of creating false penalties', () => {
    const state = createMockState(
      [
        createMockScheduleEntry({ classId: 'CS101', room: 'R999' }),
        createMockScheduleEntry({ classId: 'CS102', room: 'R101', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:30', period: 2 } }),
      ],
      [createMockRoom({ Code: 'R101', Location: 'A' }), createMockRoom({ Code: 'R999', Location: undefined })],
      [createMockLecturer()],
    );

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });
});
