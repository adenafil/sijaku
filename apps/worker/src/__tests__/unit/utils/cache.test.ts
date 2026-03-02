/**
 * Unit Tests for Cache Utilities
 * 
 * Tests caching behavior for time conversions and calculations
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import {
  TimeCache,
  EndTimeCache,
  PrayerOverlapCache,
  clearAllCaches,
  getCacheStats,
} from '../../../utils/cache.js';

describe('Cache Utilities', () => {
  beforeEach(() => {
    clearAllCaches();
  });

  describe('TimeCache', () => {
    test('caches timeToMinutes conversion', () => {
      const time = '08:30';
      
      // First call should compute and cache
      const first = TimeCache.getMinutes(time);
      expect(first).toBe(510);
      
      // Second call should return cached value
      const second = TimeCache.getMinutes(time);
      expect(second).toBe(510);
      
      // Check cache stats
      const stats = TimeCache.getStats();
      expect(stats.timeToMinutes).toBe(1);
    });

    test('caches minutesToTime conversion', () => {
      const minutes = 630; // 10:30
      
      // First call
      const first = TimeCache.getTimeString(minutes);
      expect(first).toBe('10:30');
      
      // Second call (cached)
      const second = TimeCache.getTimeString(minutes);
      expect(second).toBe('10:30');
      
      const stats = TimeCache.getStats();
      expect(stats.minutesToTime).toBe(1);
    });

    test('handles multiple times independently', () => {
      const times = ['08:00', '09:30', '10:00', '11:30'];
      
      for (const time of times) {
        TimeCache.getMinutes(time);
      }
      
      const stats = TimeCache.getStats();
      expect(stats.timeToMinutes).toBe(4);
    });

    test('clear removes all entries', () => {
      TimeCache.getMinutes('08:00');
      TimeCache.getTimeString(480);
      
      expect(TimeCache.getStats().timeToMinutes).toBe(1);
      expect(TimeCache.getStats().minutesToTime).toBe(1);
      
      TimeCache.clear();
      
      expect(TimeCache.getStats().timeToMinutes).toBe(0);
      expect(TimeCache.getStats().minutesToTime).toBe(0);
    });

    test('handles edge cases', () => {
      expect(TimeCache.getMinutes('00:00')).toBe(0);
      expect(TimeCache.getMinutes('23:59')).toBe(1439);
      expect(TimeCache.getTimeString(0)).toBe('00:00');
      expect(TimeCache.getTimeString(1439)).toBe('23:59');
    });
  });

  describe('EndTimeCache', () => {
    test('stores and retrieves end time results', () => {
      const startTime = '08:00';
      const sks = 3;
      const day = 'Monday';
      const result = { endTime: '10:20', prayerTimeAdded: 30 };
      
      // Initially not cached
      expect(EndTimeCache.has(startTime, sks, day)).toBe(false);
      expect(EndTimeCache.get(startTime, sks, day)).toBeUndefined();
      
      // Set cache
      EndTimeCache.set(startTime, sks, day, result);
      
      // Now cached
      expect(EndTimeCache.has(startTime, sks, day)).toBe(true);
      expect(EndTimeCache.get(startTime, sks, day)).toEqual(result);
    });

    test('creates unique keys for different inputs', () => {
      EndTimeCache.set('08:00', 2, 'Monday', { endTime: '09:40', prayerTimeAdded: 0 });
      EndTimeCache.set('08:00', 3, 'Monday', { endTime: '10:20', prayerTimeAdded: 0 });
      EndTimeCache.set('08:00', 2, 'Tuesday', { endTime: '09:40', prayerTimeAdded: 0 });
      
      expect(EndTimeCache.size()).toBe(3);
      
      // Verify each entry is distinct
      expect(EndTimeCache.get('08:00', 2, 'Monday')).toEqual({ endTime: '09:40', prayerTimeAdded: 0 });
      expect(EndTimeCache.get('08:00', 3, 'Monday')).toEqual({ endTime: '10:20', prayerTimeAdded: 0 });
      expect(EndTimeCache.get('08:00', 2, 'Tuesday')).toEqual({ endTime: '09:40', prayerTimeAdded: 0 });
    });

    test('clear removes all entries', () => {
      EndTimeCache.set('08:00', 2, 'Monday', { endTime: '09:40', prayerTimeAdded: 0 });
      EndTimeCache.set('09:00', 3, 'Tuesday', { endTime: '11:00', prayerTimeAdded: 30 });
      
      expect(EndTimeCache.size()).toBe(2);
      
      EndTimeCache.clear();
      
      expect(EndTimeCache.size()).toBe(0);
    });
  });

  describe('PrayerOverlapCache', () => {
    test('stores and retrieves prayer overlap results', () => {
      const startTime = '11:00';
      const sks = 3;
      const day = 'Monday';
      const result = 50;
      
      // Initially not cached
      expect(PrayerOverlapCache.get(startTime, sks, day)).toBeUndefined();
      
      // Set cache
      PrayerOverlapCache.set(startTime, sks, day, result);
      
      // Now cached
      expect(PrayerOverlapCache.get(startTime, sks, day)).toBe(result);
    });

    test('handles zero overlap correctly', () => {
      PrayerOverlapCache.set('08:00', 2, 'Monday', 0);
      
      // Zero should be distinguishable from undefined
      const cached = PrayerOverlapCache.get('08:00', 2, 'Monday');
      expect(cached).toBe(0);
      expect(cached).not.toBeUndefined();
    });

    test('creates unique keys for different inputs', () => {
      PrayerOverlapCache.set('08:00', 2, 'Monday', 0);
      PrayerOverlapCache.set('08:00', 3, 'Monday', 30);
      PrayerOverlapCache.set('11:00', 2, 'Monday', 50);
      
      expect(PrayerOverlapCache.size()).toBe(3);
    });

    test('clear removes all entries', () => {
      PrayerOverlapCache.set('08:00', 2, 'Monday', 0);
      PrayerOverlapCache.set('11:00', 3, 'Friday', 50);
      
      expect(PrayerOverlapCache.size()).toBe(2);
      
      PrayerOverlapCache.clear();
      
      expect(PrayerOverlapCache.size()).toBe(0);
    });
  });

  describe('clearAllCaches', () => {
    test('clears all cache types at once', () => {
      // Populate all caches
      TimeCache.getMinutes('08:00');
      EndTimeCache.set('08:00', 2, 'Monday', { endTime: '09:40', prayerTimeAdded: 0 });
      PrayerOverlapCache.set('08:00', 2, 'Monday', 0);
      
      // Verify populated
      expect(TimeCache.getStats().timeToMinutes).toBe(1);
      expect(EndTimeCache.size()).toBe(1);
      expect(PrayerOverlapCache.size()).toBe(1);
      
      // Clear all
      clearAllCaches();
      
      // Verify all cleared
      expect(TimeCache.getStats().timeToMinutes).toBe(0);
      expect(EndTimeCache.size()).toBe(0);
      expect(PrayerOverlapCache.size()).toBe(0);
    });
  });

  describe('getCacheStats', () => {
    test('returns comprehensive cache statistics', () => {
      // Populate all caches
      TimeCache.getMinutes('08:00');
      TimeCache.getTimeString(480);
      EndTimeCache.set('08:00', 2, 'Monday', { endTime: '09:40', prayerTimeAdded: 0 });
      PrayerOverlapCache.set('08:00', 2, 'Monday', 0);
      
      const stats = getCacheStats();
      
      expect(stats.timeCache.timeToMinutes).toBe(1);
      expect(stats.timeCache.minutesToTime).toBe(1);
      expect(stats.endTimeCache).toBe(1);
      expect(stats.prayerOverlapCache).toBe(1);
      expect(stats.totalEntries).toBe(4);
    });

    test('returns zero for empty caches', () => {
      const stats = getCacheStats();
      
      expect(stats.timeCache.timeToMinutes).toBe(0);
      expect(stats.timeCache.minutesToTime).toBe(0);
      expect(stats.endTimeCache).toBe(0);
      expect(stats.prayerOverlapCache).toBe(0);
      expect(stats.totalEntries).toBe(0);
    });
  });

  describe('Cache Isolation', () => {
    test('caches do not interfere with each other', () => {
      const time = '08:00';
      
      // Use same string in different caches
      TimeCache.getMinutes(time);
      EndTimeCache.set(time, 2, 'Monday', { endTime: '09:40', prayerTimeAdded: 0 });
      PrayerOverlapCache.set(time, 2, 'Monday', 0);
      
      // Each cache should have exactly one entry
      expect(TimeCache.getStats().timeToMinutes).toBe(1);
      expect(EndTimeCache.size()).toBe(1);
      expect(PrayerOverlapCache.size()).toBe(1);
      
      // Clear one cache, others remain
      EndTimeCache.clear();
      
      expect(TimeCache.getStats().timeToMinutes).toBe(1);
      expect(EndTimeCache.size()).toBe(0);
      expect(PrayerOverlapCache.size()).toBe(1);
    });
  });
});
