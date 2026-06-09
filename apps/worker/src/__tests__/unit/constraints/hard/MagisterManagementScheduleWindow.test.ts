import { beforeEach, describe, expect, test } from 'bun:test';
import { MagisterManagementScheduleWindow } from '../../../../constraints/hard/MagisterManagementScheduleWindow.js';
import type { ScheduleEntry, TimetableState } from '../../../../types/index.js';

function createMockScheduleEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'MM101',
    className: 'Manajemen Strategik',
    class: 'A',
    prodi: 'Magister Manajemen',
    lecturers: ['D001'],
    room: 'R101',
    timeSlot: {
      day: 'Thursday',
      startTime: '15:30',
      endTime: '17:00',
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

describe('MagisterManagementScheduleWindow', () => {
  let constraint: MagisterManagementScheduleWindow;

  beforeEach(() => {
    constraint = new MagisterManagementScheduleWindow();
  });

  test('allows Magister Manajemen classes at 15:30 and 18:30', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classType: 'pagi',
        timeSlot: { day: 'Thursday', startTime: '15:30', endTime: '18:20', period: 1 },
      }),
      createMockScheduleEntry({
        classId: 'MM102',
        timeSlot: { day: 'Friday', startTime: '18:30', endTime: '21:00', period: 2 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
  });

  test('allows Magister Manajemen sore class on Saturday morning', () => {
    const state = createMockState([
      createMockScheduleEntry({
        classType: 'sore',
        timeSlot: { day: 'Saturday', startTime: '07:30', endTime: '09:00', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
  });

  test('rejects Monday placement for Magister Manajemen', () => {
    const state = createMockState([
      createMockScheduleEntry({
        timeSlot: { day: 'Monday', startTime: '18:30', endTime: '20:00', period: 2 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(0.5);
    expect(constraint.describe(state)).toContain('15:30 or 18:30');
  });

  test('rejects illegal MM evening starts such as 20:10', () => {
    const state = createMockState([
      createMockScheduleEntry({
        timeSlot: { day: 'Thursday', startTime: '20:10', endTime: '21:00', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(0.5);
    expect(constraint.getViolations(state)[0]).toContain('20:10');
  });

  test('does not affect non-MM Saturday behavior', () => {
    const state = createMockState([
      createMockScheduleEntry({
        prodi: 'Informatika',
        timeSlot: { day: 'Saturday', startTime: '08:20', endTime: '09:50', period: 1 },
      }),
    ]);

    expect(constraint.evaluate(state)).toBe(1);
  });
});
