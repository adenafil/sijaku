import type { ScheduleEntry } from '../types/index.js';

export interface RoomCodeLike {
  Code: string;
}

export interface RoomLike {
  room: string;
}

/**
 * Normalizes a comma-separated room whitelist string into a unique array of
 * room codes.
 *
 * This helper is used when worker inputs still carry preferred/allowed rooms
 * as raw text, for example `classReq.rooms` in
 * `generateInitialSolution(...)` and room-availability checks. It trims
 * whitespace, removes empty entries, and deduplicates repeated room codes
 * while preserving their first-seen order.
 *
 * @param roomsRaw Raw comma-separated room code string from input data.
 * `null`, `undefined`, or an empty value returns an empty array.
 * @returns Normalized room-code list suitable for `allowedRooms`.
 *
 * @example
 * normalizeAllowedRooms("R101, R102, R101, ,  ,R103");
 * // => ["R101", "R102", "R103"]
 *
 * @example
 * const allowedRooms = normalizeAllowedRooms(classReq.rooms);
 * // => usage pattern in generateInitialSolution(...) before
 * // partitionRoomsByWhitelist({ allowedRooms }, suitableRooms, ...)
 *
 * @example
 * normalizeAllowedRooms(undefined);
 * // => []
 */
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

/**
 * Splits candidate rooms or room-like objects into whitelist-matching and
 * fallback buckets.
 *
 * When `entry.allowedRooms` is empty, every candidate is treated as
 * preferred so the caller can proceed without whitelist restrictions. When a
 * whitelist exists, each candidate is classified by comparing its room code
 * against that whitelist using the provided `getRoomCode` selector.
 *
 * In this codebase, the result is commonly used to prioritize room
 * assignment in `generateInitialSolution(...)` and to order valid
 * room/time-slot combinations in slot validation utilities.
 *
 * @typeParam T Candidate item type. This can be a room entity or any object
 * that carries a room code, such as a `{ room: string }` combination record.
 * @param entry Schedule entry shape containing `allowedRooms`.
 * @param candidates Candidate rooms or room-like values to partition.
 * @param getRoomCode Selector used to read the room code from each candidate.
 * @returns Two buckets:
 * `preferred` for whitelist matches, and `fallback` for the rest.
 *
 * @example
 * const { preferred, fallback } = partitionRoomsByWhitelist(
 *   { allowedRooms },
 *   suitableRooms,
 *   (candidateRoom) => candidateRoom.Code,
 * );
 * // => exact usage pattern in generateInitialSolution(...)
 *
 * @example
 * const prioritizedRooms = preferred.length > 0 ? preferred : fallback;
 * // => callers try whitelist-matching rooms first, then fall back only if
 * // no preferred room is available
 *
 * @example
 * const { preferred, fallback } = partitionRoomsByWhitelist(
 *   entry,
 *   allCombinations,
 *   (combo) => combo.room,
 * );
 * // => usage pattern from slot-validator utilities where candidates are
 * // room/time-slot combination objects rather than room entities
 */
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
