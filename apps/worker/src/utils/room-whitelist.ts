import type { ScheduleEntry } from '../types/index.js';

export interface RoomCodeLike {
  Code: string;
}

export interface RoomLike {
  room: string;
}

export function normalizeAllowedRooms(roomsRaw?: string | null): string[] {
  if (!roomsRaw) return [];

  const unique = new Set(
    roomsRaw
      .split(',')
      .map((room) => room.trim())
      .filter((room) => room.length > 0),
  );

  return Array.from(unique);
}

export function partitionRoomsByWhitelist<T>(
  entry: Pick<ScheduleEntry, 'allowedRooms'>,
  candidates: T[],
  getRoomCode: (item: T) => string,
): { preferred: T[]; fallback: T[] } {
  const allowedRooms = entry.allowedRooms ?? [];
  if (allowedRooms.length === 0) {
    return { preferred: candidates, fallback: [] };
  }

  const allowedSet = new Set(allowedRooms);
  const preferred: T[] = [];
  const fallback: T[] = [];

  for (const candidate of candidates) {
    if (allowedSet.has(getRoomCode(candidate))) {
      preferred.push(candidate);
    } else {
      fallback.push(candidate);
    }
  }

  return { preferred, fallback };
}

export function pickRoomWithWhitelistPriority<T>(
  entry: Pick<ScheduleEntry, 'allowedRooms'>,
  candidates: T[],
  getRoomCode: (item: T) => string,
  selectFromPool: (pool: T[]) => T,
): T | null {
  if (candidates.length === 0) return null;

  const { preferred, fallback } = partitionRoomsByWhitelist(
    entry,
    candidates,
    getRoomCode,
  );

  if (preferred.length > 0) {
    return selectFromPool(preferred);
  }

  if (fallback.length > 0) {
    return selectFromPool(fallback);
  }

  return null;
}

export function canUseFallbackRoom(
  entry: Pick<ScheduleEntry, 'allowedRooms'>,
  candidateRoomCode: string,
  validRoomCodes: string[],
): boolean {
  const allowedRooms = entry.allowedRooms ?? [];
  if (allowedRooms.length === 0) return true;

  if (allowedRooms.includes(candidateRoomCode)) {
    return true;
  }

  const validAllowedRooms = validRoomCodes.filter((roomCode) =>
    allowedRooms.includes(roomCode),
  );

  return validAllowedRooms.length === 0;
}
