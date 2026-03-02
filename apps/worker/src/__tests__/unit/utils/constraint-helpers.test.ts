/**
 * Unit Tests for Constraint Helper Utilities
 * 
 * Tests grouping, sorting, and overlap detection functions
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import {
  groupScheduleByKey,
  sortEntriesByStartTime,
  getEndTimeInMinutes,
  hasTimeOverlap,
  startsAfterEnd,
} from '../../../utils/index.js';
import { TimeCache, EndTimeCache, PrayerOverlapCache } from '../../../utils/cache.js';
import type { ScheduleEntry, TimetableState } from '../../../types/index.js';

// Inline mock functions to avoid import issues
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

function createMockState(options: { customEntries?: Partial<ScheduleEntry>[] } = {}): TimetableState {
  const { customEntries = [] } = options;
  
  const schedule: ScheduleEntry[] = customEntries.map(entry => createMockScheduleEntry(entry));

  return {
    schedule,
    availableTimeSlots: [],
    rooms: [],
    lecturers: [],
  };
}

describe('Constraint Helpers', () => {
  beforeEach(() => {
    TimeCache.clear();
    EndTimeCache.clear();
    PrayerOverlapCache.clear();
  });

  describe('groupScheduleByKey', () => {
    test('groups entries by day', () => {
      const entries = [
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '09:30', endTime: '11:00', period: 2 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Tuesday', startTime: '08:00', endTime: '09:30', period: 1 } }),
      ];

      const grouped = groupScheduleByKey(entries, (entry) => entry.timeSlot.day);

      expect(grouped.size).toBe(2);
      expect(grouped.get('Monday')?.length).toBe(2);
      expect(grouped.get('Tuesday')?.length).toBe(1);
    });

    test('groups entries by room', () => {
      const entries = [
        createMockScheduleEntry({ room: 'R101' }),
        createMockScheduleEntry({ room: 'R102' }),
        createMockScheduleEntry({ room: 'R101' }),
        createMockScheduleEntry({ room: 'R103' }),
      ];

      const grouped = groupScheduleByKey(entries, (entry) => entry.room);

      expect(grouped.size).toBe(3);
      expect(grouped.get('R101')?.length).toBe(2);
      expect(grouped.get('R102')?.length).toBe(1);
      expect(grouped.get('R103')?.length).toBe(1);
    });

    test('groups entries by prodi', () => {
      const entries = [
        createMockScheduleEntry({ prodi: 'TI' }),
        createMockScheduleEntry({ prodi: 'SI' }),
        createMockScheduleEntry({ prodi: 'TI' }),
      ];

      const grouped = groupScheduleByKey(entries, (entry) => entry.prodi);

      expect(grouped.size).toBe(2);
      expect(grouped.get('TI')?.length).toBe(2);
      expect(grouped.get('SI')?.length).toBe(1);
    });

    test('handles empty schedule', () => {
      const grouped = groupScheduleByKey([], (entry) => entry.timeSlot.day);
      expect(grouped.size).toBe(0);
    });

    test('handles single entry', () => {
      const entries = [createMockScheduleEntry()];
      const grouped = groupScheduleByKey(entries, (entry) => entry.timeSlot.day);
      
      expect(grouped.size).toBe(1);
      expect(grouped.get('Monday')?.length).toBe(1);
    });
  });

  describe('sortEntriesByStartTime', () => {
    test('sorts entries by start time ascending', () => {
      const entries = [
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '13:20', endTime: '14:50', period: 4 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '09:30', endTime: '11:00', period: 2 } }),
      ];

      sortEntriesByStartTime(entries);

      expect(entries[0].timeSlot.startTime).toBe('08:00');
      expect(entries[1].timeSlot.startTime).toBe('09:30');
      expect(entries[2].timeSlot.startTime).toBe('13:20');
    });

    test('handles already sorted entries', () => {
      const entries = [
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '09:30', endTime: '11:00', period: 2 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '13:20', endTime: '14:50', period: 4 } }),
      ];

      sortEntriesByStartTime(entries);

      expect(entries[0].timeSlot.startTime).toBe('08:00');
      expect(entries[1].timeSlot.startTime).toBe('09:30');
      expect(entries[2].timeSlot.startTime).toBe('13:20');
    });

    test('handles reverse sorted entries', () => {
      const entries = [
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '16:20', endTime: '17:50', period: 6 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '13:20', endTime: '14:50', period: 4 } }),
        createMockScheduleEntry({ timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 } }),
      ];

      sortEntriesByStartTime(entries);

      expect(entries[0].timeSlot.startTime).toBe('08:00');
      expect(entries[1].timeSlot.startTime).toBe('13:20');
      expect(entries[2].timeSlot.startTime).toBe('16:20');
    });

    test('handles single entry', () => {
      const entries = [createMockScheduleEntry()];
      sortEntriesByStartTime(entries);
      expect(entries.length).toBe(1);
    });

    test('handles empty array', () => {
      const entries: ReturnType<typeof createMockScheduleEntry>[] = [];
      sortEntriesByStartTime(entries);
      expect(entries.length).toBe(0);
    });
  });

  describe('getEndTimeInMinutes', () => {
    test('calculates end time in minutes for basic entry', () => {
      const entry = createMockScheduleEntry({
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
        sks: 2,
      });

      const endMinutes = getEndTimeInMinutes(entry);
      
      // 08:00 + (2 * 50 min) = 09:40 = 580 minutes
      expect(endMinutes).toBe(580);
    });

    test('calculates end time with prayer time', () => {
      const entry = createMockScheduleEntry({
        timeSlot: { day: 'Friday', startTime: '11:00', endTime: '14:20', period: 3 },
        sks: 3,
      });

      const endMinutes = getEndTimeInMinutes(entry);
      
      // 11:00 + (3 * 50 min) + 50 min (prayer) = 14:20 = 860 minutes
      expect(endMinutes).toBe(860);
    });

    test('handles different SKS values', () => {
      const entry1 = createMockScheduleEntry({
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '08:50', period: 1 },
        sks: 1,
      });
      
      const entry2 = createMockScheduleEntry({
        timeSlot: { day: 'Monday', startTime: '08:00', endTime: '10:30', period: 1 },
        sks: 3,
      });

      expect(getEndTimeInMinutes(entry1)).toBe(530); // 08:50
      expect(getEndTimeInMinutes(entry2)).toBe(630); // 10:30
    });
  });

  describe('hasTimeOverlap', () => {
    test('returns true when ranges overlap', () => {
      // Range 1: 08:00-09:30 (480-570)
      // Range 2: 09:00-10:30 (540-630)
      expect(hasTimeOverlap(480, 570, 540, 630)).toBe(true);
      
      // Range 1: 09:00-10:30 (540-630)
      // Range 2: 08:00-09:30 (480-570)
      expect(hasTimeOverlap(540, 630, 480, 570)).toBe(true);
    });

    test('returns false when ranges do not overlap', () => {
      // Range 1: 08:00-09:30 (480-570)
      // Range 2: 10:00-11:30 (600-690)
      expect(hasTimeOverlap(480, 570, 600, 690)).toBe(false);
      
      // Range 1: 10:00-11:30 (600-690)
      // Range 2: 08:00-09:30 (480-570)
      expect(hasTimeOverlap(600, 690, 480, 570)).toBe(false);
    });

    test('returns false when ranges just touch (end == start)', () => {
      // Range 1: 08:00-09:30 (480-570)
      // Range 2: 09:30-11:00 (570-660)
      expect(hasTimeOverlap(480, 570, 570, 660)).toBe(false);
    });

    test('returns true for complete overlap (one inside another)', () => {
      // Range 1: 08:00-11:00 (480-660)
      // Range 2: 09:00-10:00 (540-600)
      expect(hasTimeOverlap(480, 660, 540, 600)).toBe(true);
    });

    test('returns true for identical ranges', () => {
      // Range 1: 08:00-09:30 (480-570)
      // Range 2: 08:00-09:30 (480-570)
      expect(hasTimeOverlap(480, 570, 480, 570)).toBe(true);
    });
  });

  describe('startsAfterEnd', () => {
    test('returns true when second starts after first ends', () => {
      // Entry 1 ends at 09:30 (570)
      // Entry 2 starts at 10:00 (600)
      expect(startsAfterEnd(570, 600)).toBe(true);
    });

    test('returns true when second starts exactly when first ends', () => {
      // Entry 1 ends at 09:30 (570)
      // Entry 2 starts at 09:30 (570)
      expect(startsAfterEnd(570, 570)).toBe(true);
    });

    test('returns false when second starts before first ends', () => {
      // Entry 1 ends at 09:30 (570)
      // Entry 2 starts at 09:00 (540)
      expect(startsAfterEnd(570, 540)).toBe(false);
    });

    test('returns false when second starts during first', () => {
      // Entry 1 ends at 09:30 (570)
      // Entry 2 starts at 09:15 (555)
      expect(startsAfterEnd(570, 555)).toBe(false);
    });
  });

  describe('Integration: Real-world scenario', () => {
    test('detects conflicts in a schedule', () => {
      const state = createMockState({
        customEntries: [
          {
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
            sks: 2,
          },
          {
            classId: 'CS102',
            lecturers: ['D001'], // Same lecturer
            timeSlot: { day: 'Monday', startTime: '09:00', endTime: '10:30', period: 1 }, // Overlaps!
            sks: 2,
          },
        ],
      });

      // Group by day
      const byDay = groupScheduleByKey(state.schedule, (entry) => entry.timeSlot.day);
      const mondayEntries = byDay.get('Monday') || [];
      
      // Sort by start time
      sortEntriesByStartTime(mondayEntries);
      
      // Check for overlap
      const entry1 = mondayEntries[0];
      const entry2 = mondayEntries[1];
      
      const end1 = getEndTimeInMinutes(entry1); // 08:00 + 100 = 09:40
      const start2 = 540; // 09:00 in minutes
      
      // entry2 starts at 09:00, entry1 ends at 09:40
      // They overlap because 09:00 < 09:40
      expect(startsAfterEnd(end1, start2)).toBe(false);
      expect(hasTimeOverlap(480, end1, start2, start2 + 100)).toBe(true);
    });

    test('no conflict for back-to-back classes', () => {
      const state = createMockState({
        customEntries: [
          {
            classId: 'CS101',
            lecturers: ['D001'],
            timeSlot: { day: 'Monday', startTime: '08:00', endTime: '09:30', period: 1 },
            sks: 2,
          },
          {
            classId: 'CS102',
            lecturers: ['D001'], // Same lecturer
            timeSlot: { day: 'Monday', startTime: '09:40', endTime: '11:10', period: 2 }, // Starts right after!
            sks: 2,
          },
        ],
      });

      const byDay = groupScheduleByKey(state.schedule, (entry) => entry.timeSlot.day);
      const mondayEntries = byDay.get('Monday') || [];
      sortEntriesByStartTime(mondayEntries);
      
      const entry1 = mondayEntries[0];
      const entry2 = mondayEntries[1];
      
      const end1 = getEndTimeInMinutes(entry1); // 09:40 = 580
      const start2 = 580; // 09:40 = 580
      
      // entry2 starts exactly when entry1 ends - no overlap
      expect(startsAfterEnd(end1, start2)).toBe(true);
      expect(hasTimeOverlap(480, end1, start2, start2 + 100)).toBe(false);
    });
  });
});
