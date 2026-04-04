/**
 * Unit Tests for Time Utilities
 * 
 * Tests time conversion, prayer time calculations, and time validation
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import {
  timeToMinutes,
  minutesToTime,
  getPrayerTimeOverlap,
  calculateEndTime,
  isValidFridayStartTime,
  isStartingDuringPrayerTime,
} from '../../../utils/index.js';
import { TimeCache, EndTimeCache, PrayerOverlapCache } from '../../../utils/cache.js';

// Reset caches before each test for isolation
describe('Time Utilities', () => {
  beforeEach(() => {
    TimeCache.clear();
    EndTimeCache.clear();
    PrayerOverlapCache.clear();
  });

  describe('timeToMinutes', () => {
    test('converts valid time strings to minutes', () => {
      expect(timeToMinutes('00:00')).toBe(0);
      expect(timeToMinutes('08:00')).toBe(480);
      expect(timeToMinutes('12:30')).toBe(750);
      expect(timeToMinutes('15:45')).toBe(945);
      expect(timeToMinutes('23:59')).toBe(1439);
    });

    test('returns cached value on second call', () => {
      const time = '10:30';
      const first = timeToMinutes(time);
      const second = timeToMinutes(time);
      expect(first).toBe(second);
      expect(TimeCache.getStats().timeToMinutes).toBe(1);
    });

    test('handles edge cases', () => {
      expect(timeToMinutes('00:00')).toBe(0);
      expect(timeToMinutes('24:00')).toBe(1440);
    });
  });

  describe('minutesToTime', () => {
    test('converts minutes to time strings', () => {
      expect(minutesToTime(0)).toBe('00:00');
      expect(minutesToTime(480)).toBe('08:00');
      expect(minutesToTime(750)).toBe('12:30');
      expect(minutesToTime(945)).toBe('15:45');
      expect(minutesToTime(1439)).toBe('23:59');
    });

    test('handles single digit hours and minutes', () => {
      expect(minutesToTime(65)).toBe('01:05');
      expect(minutesToTime(5)).toBe('00:05');
    });

    test('returns cached value on second call', () => {
      const minutes = 630;
      const first = minutesToTime(minutes);
      const second = minutesToTime(minutes);
      expect(first).toBe(second);
    });
  });

  describe('getPrayerTimeOverlap', () => {
    test('returns 0 when class does not overlap with prayer times', () => {
      // Morning class - no prayer overlap
      expect(getPrayerTimeOverlap('08:00', 3, 'Monday')).toBe(0);
      
      // Afternoon class after Ashar
      expect(getPrayerTimeOverlap('16:00', 2, 'Monday')).toBe(0);
      
      // Evening class after Maghrib
      expect(getPrayerTimeOverlap('19:00', 2, 'Monday')).toBe(0);
    });

    test('calculates Dzuhur overlap correctly', () => {
      // Class: 11:00-13:30 (3 SKS = 150 min), spans through Dzuhur 11:40-12:30
      // Ends at 13:30 (810 min), which is after prayer ends at 12:30 (750 min), so add 50 minutes
      expect(getPrayerTimeOverlap('11:00', 3, 'Monday')).toBe(50);
      
      // Class: 10:50 with 2 SKS reaches break start at 11:40, then continues after break
      expect(getPrayerTimeOverlap('10:50', 2, 'Monday')).toBe(50);
      
      // Class: 10:00-11:30 (2 SKS = 100 min), ends exactly at prayer start
      // Ends at 11:30, prayer starts at 11:40, no overlap
      expect(getPrayerTimeOverlap('10:00', 2, 'Monday')).toBe(0);

      // Required case: 10:00 + 3 SKS should cross Dzuhur break
      expect(getPrayerTimeOverlap('10:00', 3, 'Monday')).toBe(50);
    });

    test('calculates Ashar overlap correctly', () => {
      // Class: 14:50-16:20 (2 SKS), spans through Ashar 15:00-15:30
      // Ends at 16:20, after Ashar ends at 15:30, so add 30 minutes
      expect(getPrayerTimeOverlap('14:50', 2, 'Monday')).toBe(30);
      
      // Class: 15:00-16:00 (2 SKS, starts exactly at Ashar start)
      // Ends at 16:00, after Ashar ends at 15:30, so add 30 minutes
      expect(getPrayerTimeOverlap('15:00', 2, 'Monday')).toBe(30);
      
      // Class: 15:30-16:20 (2 SKS, starts exactly at Ashar end)
      // Starts at 15:30, no overlap with Ashar
      expect(getPrayerTimeOverlap('15:30', 2, 'Monday')).toBe(0);
    });

    test('calculates Maghrib overlap correctly', () => {
      // Class: 17:50-19:20 (2 SKS), spans through Maghrib 18:00-18:30
      // Ends at 19:20, after Maghrib ends at 18:30, so add 30 minutes
      expect(getPrayerTimeOverlap('17:50', 2, 'Monday')).toBe(30);
      
      // Class: 18:30-19:20 (2 SKS, starts exactly at Maghrib end)
      // Starts at 18:30, no overlap with Maghrib
      expect(getPrayerTimeOverlap('18:30', 2, 'Monday')).toBe(0);
    });

    test('caches results', () => {
      const key = { startTime: '11:00', sks: 3, day: 'Monday' };
      const first = getPrayerTimeOverlap(key.startTime, key.sks, key.day);
      const second = getPrayerTimeOverlap(key.startTime, key.sks, key.day);
      expect(first).toBe(second);
    });
  });

  describe('calculateEndTime', () => {
    test('calculates end time without prayer overlap', () => {
      const result = calculateEndTime('08:00', 2, 'Monday');
      expect(result.endTime).toBe('09:40'); // 08:00 + 100 min
      expect(result.prayerTimeAdded).toBe(0);
    });

    test('calculates end time with Dzuhur overlap (required scenario)', () => {
      const result = calculateEndTime('10:00', 3, 'Monday');
      // 10:00 + 150 teaching minutes + 50 break = 13:20
      expect(result.endTime).toBe('13:20');
      expect(result.prayerTimeAdded).toBe(50);
    });

    test('calculates end time with Ashar overlap', () => {
      const result = calculateEndTime('14:50', 2, 'Monday');
      // 14:50 + 100 min + 30 min (prayer) = 17:00
      expect(result.endTime).toBe('17:00');
      expect(result.prayerTimeAdded).toBe(30);
    });

    test('calculates end time with Maghrib overlap', () => {
      const result = calculateEndTime('17:50', 2, 'Monday');
      // 17:50 + 100 min + 30 min (prayer) = 20:00
      expect(result.endTime).toBe('20:00');
      expect(result.prayerTimeAdded).toBe(30);
    });

    test('handles single SKS', () => {
      const result = calculateEndTime('08:00', 1, 'Monday');
      expect(result.endTime).toBe('08:50'); // 08:00 + 50 min
      expect(result.prayerTimeAdded).toBe(0);
    });

    test('handles edge case at prayer boundary', () => {
      // 10:50 + 100 teaching minutes hits Dzuhur break and must continue after break
      const result1 = calculateEndTime('10:50', 2, 'Monday');
      expect(result1.endTime).toBe('13:20');
      expect(result1.prayerTimeAdded).toBe(50);
      
      // Starting exactly at break start is invalid as start-time, but end-time calc still skips break
      const result2 = calculateEndTime('11:40', 1, 'Monday');
      expect(result2.endTime).toBe('13:20');
      expect(result2.prayerTimeAdded).toBe(50);
    });

    test('handles classes crossing multiple break windows', () => {
      const result = calculateEndTime('14:10', 5, 'Monday');
      // Crosses Ashar (30) and Maghrib (30): 250 + 60 => 19:20
      expect(result.endTime).toBe('19:20');
      expect(result.prayerTimeAdded).toBe(60);
    });

    test('caches results', () => {
      const startTime = '08:00';
      const sks = 2;
      const day = 'Monday';
      
      const first = calculateEndTime(startTime, sks, day);
      const second = calculateEndTime(startTime, sks, day);
      
      expect(first).toEqual(second);
      expect(EndTimeCache.size()).toBe(1);
    });
  });

  describe('isValidFridayStartTime', () => {
    test('returns true for valid Friday start times', () => {
      expect(isValidFridayStartTime('08:00')).toBe(true);
      expect(isValidFridayStartTime('09:30')).toBe(true);
      expect(isValidFridayStartTime('10:00')).toBe(true);
      expect(isValidFridayStartTime('13:20')).toBe(true);
      expect(isValidFridayStartTime('14:50')).toBe(true);
    });

    test('returns false for prohibited times', () => {
      expect(isValidFridayStartTime('11:00')).toBe(false);
      expect(isValidFridayStartTime('11:40')).toBe(false);
      expect(isValidFridayStartTime('12:00')).toBe(false);
      expect(isValidFridayStartTime('12:30')).toBe(false);
      expect(isValidFridayStartTime('13:00')).toBe(false);
    });
  });

  describe('isStartingDuringPrayerTime', () => {
    test('returns false for times outside prayer times', () => {
      expect(isStartingDuringPrayerTime('08:00')).toBe(false);
      expect(isStartingDuringPrayerTime('12:30')).toBe(false); // Exactly at end
      expect(isStartingDuringPrayerTime('15:30')).toBe(false); // Exactly at end
      expect(isStartingDuringPrayerTime('18:30')).toBe(false); // Exactly at end
    });

    test('returns true for break start boundaries', () => {
      expect(isStartingDuringPrayerTime('11:40')).toBe(true);
      expect(isStartingDuringPrayerTime('15:00')).toBe(true);
      expect(isStartingDuringPrayerTime('18:00')).toBe(true);
    });

    test('returns true for times during Dzuhur', () => {
      expect(isStartingDuringPrayerTime('11:41')).toBe(true);
      expect(isStartingDuringPrayerTime('12:00')).toBe(true);
      expect(isStartingDuringPrayerTime('12:29')).toBe(true);
    });

    test('returns true for times during Ashar', () => {
      expect(isStartingDuringPrayerTime('15:01')).toBe(true);
      expect(isStartingDuringPrayerTime('15:15')).toBe(true);
      expect(isStartingDuringPrayerTime('15:29')).toBe(true);
    });

    test('returns true for times during Maghrib', () => {
      expect(isStartingDuringPrayerTime('18:01')).toBe(true);
      expect(isStartingDuringPrayerTime('18:15')).toBe(true);
      expect(isStartingDuringPrayerTime('18:29')).toBe(true);
    });
  });

  describe('Integration: round-trip conversion', () => {
    test('minutesToTime and timeToMinutes are inverse operations', () => {
      const testTimes = ['00:00', '08:00', '12:30', '15:45', '23:59'];
      
      for (const time of testTimes) {
        const minutes = timeToMinutes(time);
        const converted = minutesToTime(minutes);
        expect(converted).toBe(time);
      }
    });

    test('end time calculation consistency', () => {
      // Calculate end time, then convert back
      const { endTime } = calculateEndTime('10:00', 2, 'Monday');
      const endMinutes = timeToMinutes(endTime);
      const startMinutes = timeToMinutes('10:00');
      
      // Should be start + (2 * 50) = 100 minutes
      expect(endMinutes - startMinutes).toBe(100);
    });
  });
});
