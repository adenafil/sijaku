import { beforeEach, describe, expect, test } from 'bun:test';
import { getValidTimeSlots, initializeTimeSlots } from '../../../utils/index.js';
import type { ScheduleEntry, TimetableState } from '../../../types/index.js';

function createMockState(schedule: ScheduleEntry[] = []): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms: [],
    lecturers: [],
  };
}

function createMockEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'MM101',
    className: 'Manajemen Strategik',
    class: 'MM-A',
    prodi: 'Magister Manajemen',
    lecturers: ['D001'],
    room: 'R101',
    timeSlot: {
      day: 'Thursday',
      startTime: '15:30',
      endTime: '17:00',
      period: 1,
    },
    sks: 2,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
    ...overrides,
  };
}

describe('slot-validator Magister Management policy', () => {
  beforeEach(() => {
    initializeTimeSlots();
  });

  test('keeps Thursday evening, Friday evening, and Saturday morning slots for MM pagi classes', () => {
    const validSlots = getValidTimeSlots(createMockState(), createMockEntry({ classType: 'pagi' }));
    const slotKeys = validSlots.map((slot) => `${slot.day}::${slot.startTime}`);

    expect(slotKeys).toContain('Thursday::15:30');
    expect(slotKeys).toContain('Friday::15:30');
    expect(slotKeys).toContain('Friday::18:30');
    expect(slotKeys).toContain('Saturday::07:30');
    expect(slotKeys).not.toContain('Thursday::16:20');
    expect(slotKeys).not.toContain('Friday::17:10');
    expect(slotKeys).not.toContain('Saturday::20:10');
  });

  test('excludes Monday-Wednesday for MM classes regardless of classType', () => {
    const validSlots = getValidTimeSlots(createMockState(), createMockEntry({ classType: 'sore' }));

    expect(validSlots.some((slot) => ['Monday', 'Tuesday', 'Wednesday'].includes(slot.day))).toBe(false);
    expect(validSlots.some((slot) => slot.day === 'Thursday' && slot.startTime < '15:30')).toBe(false);
    expect(validSlots.some((slot) => slot.day === 'Friday' && slot.startTime < '15:30')).toBe(false);
  });

  test('preserves non-MM behavior, including Saturday restriction', () => {
    const validSlots = getValidTimeSlots(
      createMockState(),
      createMockEntry({ prodi: 'Informatika', classType: 'pagi' }),
    );

    expect(validSlots.some((slot) => slot.day === 'Saturday')).toBe(false);
    expect(validSlots.some((slot) => slot.day === 'Monday')).toBe(true);
  });

  test('filters MM slots that would introduce an illegal same-cohort gap', () => {
    const validSlots = getValidTimeSlots(
      createMockState([
        createMockEntry({
          classId: 'MM201',
          timeSlot: { day: 'Thursday', startTime: '15:30', endTime: '18:20', period: 1 },
        }),
      ]),
      createMockEntry({ classId: 'MM202', class: 'MM-A', classType: 'pagi' }),
    );

    const slotKeys = validSlots
      .filter((slot) => slot.day === 'Thursday')
      .map((slot) => `${slot.day}::${slot.startTime}`);

    expect(slotKeys).toContain('Thursday::18:30');
    expect(slotKeys).not.toContain('Thursday::20:10');
  });
});
