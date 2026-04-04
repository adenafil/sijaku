import { describe, test, expect, beforeEach } from 'bun:test';
import { ClassDailyCourseLoadPreference } from '../../../../constraints/soft/ClassDailyCourseLoadPreference.js';
import type { ScheduleEntry, TimetableState } from '../../../../types/index.js';

function createMockScheduleEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'CS101',
    className: 'Intro',
    class: 'IF-1A',
    prodi: 'IF',
    lecturers: ['D001'],
    room: 'R101',
    timeSlot: {
      day: 'Monday',
      startTime: '08:00',
      endTime: '09:40',
      period: 1,
    },
    sks: 2,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 0,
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

describe('ClassDailyCourseLoadPreference', () => {
  let constraint: ClassDailyCourseLoadPreference;

  beforeEach(() => {
    constraint = new ClassDailyCourseLoadPreference();
  });

  test('returns 1 when each class-entry/day has <=2 courses', () => {
    const state = createMockState([
      createMockScheduleEntry({ classId: 'C1', class: 'IF-1A' }),
      createMockScheduleEntry({
        classId: 'C2',
        class: 'IF-1A',
        timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 },
      }),
      createMockScheduleEntry({
        classId: 'C3',
        class: 'IF-1A',
        timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:40', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
  });

  test('returns 0.35 when a class-entry/day has exactly 3 courses', () => {
    const state = createMockState([
      createMockScheduleEntry({ classId: 'C1', class: 'IF-1A' }),
      createMockScheduleEntry({ classId: 'C2', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 } }),
      createMockScheduleEntry({ classId: 'C3', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '12:30', endTime: '14:10', period: 3 } }),
    ]);

    expect(constraint.evaluate(state)).toBe(0.35);
  });

  test('returns 0 when a class-entry/day has >=4 courses', () => {
    const state = createMockState([
      createMockScheduleEntry({ classId: 'C1', class: 'IF-1A' }),
      createMockScheduleEntry({ classId: 'C2', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '09:10', endTime: '10:50', period: 2 } }),
      createMockScheduleEntry({ classId: 'C3', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '12:30', endTime: '14:10', period: 3 } }),
      createMockScheduleEntry({ classId: 'C4', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '15:30', endTime: '17:10', period: 4 } }),
    ]);

    expect(constraint.evaluate(state)).toBe(0);
  });

  test('returns average score across groups', () => {
    const state = createMockState([
      createMockScheduleEntry({ classId: 'A1', class: 'IF-1A' }),
      createMockScheduleEntry({ classId: 'A2', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 } }),

      createMockScheduleEntry({ classId: 'B1', class: 'AK-1B' }),
      createMockScheduleEntry({ classId: 'B2', class: 'AK-1B', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 } }),
      createMockScheduleEntry({ classId: 'B3', class: 'AK-1B', timeSlot: { day: 'Monday', startTime: '12:30', endTime: '14:10', period: 3 } }),
    ]);

    // Group IF-1A Monday = 2 => 1.0, Group AK-1B Monday = 3 => 0.35, average = 0.675
    expect(constraint.evaluate(state)).toBe(0.675);
  });

  test('getViolations returns entries with >2 courses', () => {
    const state = createMockState([
      createMockScheduleEntry({ classId: 'C1', class: 'IF-1A' }),
      createMockScheduleEntry({ classId: 'C2', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '10:00', endTime: '11:40', period: 2 } }),
      createMockScheduleEntry({ classId: 'C3', class: 'IF-1A', timeSlot: { day: 'Monday', startTime: '12:30', endTime: '14:10', period: 3 } }),
    ]);

    const violations = constraint.getViolations(state);
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain('preferred <=2');
  });
});

