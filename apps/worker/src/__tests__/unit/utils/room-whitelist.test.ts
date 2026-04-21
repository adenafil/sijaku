import { describe, expect, test } from 'bun:test';
import {
  canUseFallbackRoom,
  normalizeAllowedRooms,
  partitionRoomsByWhitelist,
} from '../../../utils/room-whitelist.js';

describe('room-whitelist utils', () => {
  test('normalizeAllowedRooms trims, deduplicates, and removes empty values', () => {
    expect(normalizeAllowedRooms('R101, R102, R101, ,  ,R103')).toEqual([
      'R101',
      'R102',
      'R103',
    ]);
  });

  test('partitionRoomsByWhitelist returns preferred + fallback buckets', () => {
    const entry = { allowedRooms: ['R101', 'R102'] };
    const candidates = [{ Code: 'R101' }, { Code: 'R201' }, { Code: 'R102' }];
    const buckets = partitionRoomsByWhitelist(entry, candidates, (room) => room.Code);

    expect(buckets.preferred.map((room) => room.Code)).toEqual(['R101', 'R102']);
    expect(buckets.fallback.map((room) => room.Code)).toEqual(['R201']);
  });

  test('canUseFallbackRoom allows fallback only when no valid preferred rooms remain', () => {
    const entry = { allowedRooms: ['R101'] };

    expect(canUseFallbackRoom(entry, 'R201', ['R101', 'R201'])).toBe(false);
    expect(canUseFallbackRoom(entry, 'R201', ['R201'])).toBe(true);
    expect(canUseFallbackRoom(entry, 'R101', ['R101', 'R201'])).toBe(true);
  });
});
