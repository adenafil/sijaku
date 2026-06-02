import { describe, expect, test } from 'bun:test';
import {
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

  test('partitionRoomsByWhitelist keeps non-matching rooms separate from allowed rooms', () => {
    const entry = { allowedRooms: ['R101'] };
    const candidates = [{ Code: 'R101' }, { Code: 'R201' }];
    const buckets = partitionRoomsByWhitelist(entry, candidates, (room) => room.Code);

    expect(buckets.preferred.map((room) => room.Code)).toEqual(['R101']);
    expect(buckets.fallback.map((room) => room.Code)).toEqual(['R201']);
  });
});
