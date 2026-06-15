import { beforeEach, describe, expect, test } from 'bun:test';
import {
  getValidTimeSlotAndRoomCombinationsWithPriority,
  initializeTimeSlots,
} from '../../../utils/index.js';
import type { ScheduleEntry, TimetableState } from '../../../types/index.js';

function createMockState(schedule: ScheduleEntry[] = []): TimetableState {
  return {
    schedule,
    availableTimeSlots: [],
    rooms: [
      { Code: 'R101', Name: 'Room 101', Type: 'theory', Capacity: 40 },
      { Code: 'R102', Name: 'Room 102', Type: 'theory', Capacity: 40 },
    ],
    lecturers: [
      {
        'Prodi Code': 'IF',
        Code: 'DSN01',
        Name: 'Lecturer 1',
        Prefered_Time: '',
        Research_Day: '',
        Transit_Time: 0,
        Max_Daily_Periods: 8,
        Prefered_Room: '',
      },
    ],
  };
}

function createMockEntry(overrides: Partial<ScheduleEntry> = {}): ScheduleEntry {
  return {
    classId: 'IF101',
    className: 'Algoritma',
    class: 'IF-1A',
    prodi: 'INFORMATIKA',
    lecturers: ['DSN01'],
    allowedRooms: ['R101'],
    room: 'R101',
    timeSlot: {
      day: 'Monday',
      startTime: '07:30',
      endTime: '08:20',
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

describe('slot-validator whitelist priority', () => {
  beforeEach(() => {
    initializeTimeSlots();
  });

  test('returns only whitelist combinations when whitelist rooms are feasible', () => {
    const entry = createMockEntry();
    const state = createMockState([entry]);

    const combinations = getValidTimeSlotAndRoomCombinationsWithPriority(
      state,
      entry,
    );

    expect(combinations.preferred.length).toBeGreaterThan(0);
    expect(combinations.preferred.every((combo) => combo.room === 'R101')).toBe(
      true,
    );
    expect(combinations.acceptable.length).toBe(0);
  });

  test('returns fallback combinations outside allowed rooms when allowlist is not feasible', () => {
    const entry = createMockEntry({ allowedRooms: ['R999'] });
    const state = createMockState([entry]);

    const combinations = getValidTimeSlotAndRoomCombinationsWithPriority(
      state,
      entry,
    );

    expect(combinations.preferred.length).toBe(0);
    expect(combinations.acceptable.length).toBeGreaterThan(0);
    expect(combinations.all.length).toBeGreaterThan(0);
    expect(combinations.acceptable.every((combo) => combo.room !== 'R999')).toBe(
      true,
    );
    expect(combinations.all.every((combo) => combo.room !== 'R999')).toBe(true);
  });
});
