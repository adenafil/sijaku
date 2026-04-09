import { beforeEach, describe, expect, test } from 'bun:test';
import { getValidTimeSlots, initializeTimeSlots, isTimeSlotValid } from '../../../utils/index.js';
import type { ScheduleEntry, TimetableState, TimeSlot } from '../../../types/index.js';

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
    classId: 'IF13KA14',
    className: 'Kalkulus',
    class: 'IF-1B',
    prodi: 'INFORMATIKA',
    lecturers: ['NGT'],
    room: 'B2-R1',
    timeSlot: {
      day: 'Monday',
      startTime: '07:30',
      endTime: '08:20',
      period: 1,
    },
    sks: 4,
    needsLab: false,
    participants: 30,
    classType: 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
    ...overrides,
  };
}

describe('slot-validator Friday hardening', () => {
  beforeEach(() => {
    initializeTimeSlots();
  });

  test('getValidTimeSlots excludes Friday 09:10 for 4 SKS because it overlaps 11:40-13:10', () => {
    const state = createMockState();
    const entry = createMockEntry({ sks: 4 });

    const validSlots = getValidTimeSlots(state, entry, false, true);
    const fridayStarts = validSlots
      .filter((slot) => slot.day === 'Friday')
      .map((slot) => slot.startTime);

    expect(fridayStarts).not.toContain('09:10');
  });

  test('getValidTimeSlots keeps Friday 13:20 as valid start when no other conflicts exist', () => {
    const state = createMockState();
    const entry = createMockEntry({ sks: 2 });

    const validSlots = getValidTimeSlots(state, entry, false, true);
    const fridayStarts = validSlots
      .filter((slot) => slot.day === 'Friday')
      .map((slot) => slot.startTime);

    expect(fridayStarts).toContain('13:20');
  });

  test('isTimeSlotValid rejects Friday 09:10 for 4 SKS', () => {
    const state = createMockState();
    const entry = createMockEntry({ sks: 4 });

    const fridaySlot: TimeSlot = {
      day: 'Friday',
      startTime: '09:10',
      endTime: '10:00',
      period: 3,
    };

    expect(isTimeSlotValid(state, entry, fridaySlot)).toBe(false);
  });

  test('isTimeSlotValid accepts Friday 13:20 for 2 SKS', () => {
    const state = createMockState();
    const entry = createMockEntry({ sks: 2 });

    const fridaySlot: TimeSlot = {
      day: 'Friday',
      startTime: '13:20',
      endTime: '14:10',
      period: 7,
    };

    expect(isTimeSlotValid(state, entry, fridaySlot)).toBe(true);
  });
});
