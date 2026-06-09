import { describe, expect, test } from 'bun:test';
import { MagisterManagementSequentialClasses } from '../../../../constraints/hard/MagisterManagementSequentialClasses.js';
import type { ScheduleEntry, TimetableState } from '../../../../types/index.js';

function createEntry(
  classId: string,
  day: string,
  startTime: string,
  endTime: string,
  overrides: Partial<ScheduleEntry> = {},
): ScheduleEntry {
  return {
    classId,
    className: classId,
    class: 'MM-1A',
    prodi: 'Magister Manajemen',
    lecturers: [classId],
    room: 'R101',
    timeSlot: { day, startTime, endTime, period: 1 },
    sks: 3,
    needsLab: false,
    participants: 25,
    classType: 'pagi',
    prayerTimeAdded: 0,
    ...overrides,
  };
}

function createState(schedule: ScheduleEntry[]): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms: [],
    lecturers: [],
  };
}

describe('MagisterManagementSequentialClasses', () => {
  const constraint = new MagisterManagementSequentialClasses();

  test('accepts directly adjacent MM classes on the same day', () => {
    const state = createState([
      createEntry('MM101', 'Saturday', '07:30', '10:00'),
      createEntry('MM102', 'Saturday', '10:00', '13:20'),
      createEntry('MM103', 'Saturday', '13:20', '16:20'),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.getViolations(state)).toEqual([]);
  });

  test('accepts MM gaps caused only by mandatory breaks', () => {
    const state = createState([
      createEntry('MM201', 'Thursday', '17:10', '18:00', { sks: 1 }),
      createEntry('MM202', 'Thursday', '18:30', '21:00'),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
    expect(constraint.describe(state)).toBeUndefined();
  });

  test('rejects additional idle gap beyond mandatory breaks', () => {
    const state = createState([
      createEntry('MM301', 'Thursday', '15:30', '18:20'),
      createEntry('MM302', 'Thursday', '20:10', '21:00'),
    ]);

    expect(constraint.evaluate(state)).toBe(0.5);
    expect(constraint.getViolations(state)[0]).toContain('illegal');
    expect(constraint.getViolations(state)[0]).toContain('MM301');
    expect(constraint.getViolations(state)[0]).toContain('MM302');
  });

  test('groups by MM cohort instead of all MM classes globally', () => {
    const state = createState([
      createEntry('MM401', 'Thursday', '15:30', '18:20', { class: 'MM-1A' }),
      createEntry('MM402', 'Thursday', '20:10', '21:00', { class: 'MM-2A' }),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
  });
});
