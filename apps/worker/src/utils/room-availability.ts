/**
 * Room availability checking utilities
 */

import type { Room, ClassRequirement, ScheduleEntry, TimeSlot } from "../types/index.js";
import { LAB_ROOMS, NON_LAB_ROOMS } from "./room-constants.js";
import { calculateEndTime, timeToMinutes } from "./time.js";
import { normalizeAllowedRooms } from './room-whitelist.js';

/**
 * Check if a room is available at a given time slot
 */
export function isRoomAvailable(
  schedule: ScheduleEntry[],
  room: string,
  timeSlot: TimeSlot,
  sks: number
): boolean {
  for (const entry of schedule) {
    if (entry.room !== room) continue;
    if (entry.timeSlot.day !== timeSlot.day) continue;

    const calc1 = calculateEndTime(entry.timeSlot.startTime, entry.sks, entry.timeSlot.day);
    const calc2 = calculateEndTime(timeSlot.startTime, sks, timeSlot.day);

    const start1 = timeToMinutes(entry.timeSlot.startTime);
    const end1 = timeToMinutes(calc1.endTime);
    const start2 = timeToMinutes(timeSlot.startTime);
    const end2 = timeToMinutes(calc2.endTime);

    if (start1 < end2 && start2 < end1) {
      return false;
    }
  }

  return true;
}

/**
 * Get available rooms for a class at a given time slot
 * Priority order:
 * 1. Specific rooms from requirement (strict allowlist when present)
 * 2. Lab rooms for lab classes
 * 3. Non-lab rooms for non-lab classes
 * 4. Overflow to lab (non-lab classes using lab rooms)
 * 5. Any available room
 */
export function getAvailableRooms(
  allRooms: Room[],
  schedule: ScheduleEntry[],
  classReq: ClassRequirement,
  timeSlot: TimeSlot,
  participants: number,
  needsLab: boolean,
  _courseName: string,
  _prodi: string
): string[] {
  const sks = classReq.SKS || 3;

  let roomCodes: string[] = [];

  // Priority 1: Specific rooms from requirement - strict allowlist
  const allowedRooms = normalizeAllowedRooms(classReq.rooms);
  if (allowedRooms.length > 0) {
    roomCodes = allowedRooms
      .filter((roomCode) => roomCode.length > 0)
      .filter((roomCode) => {
        const room = allRooms.find((candidateRoom) => candidateRoom.Code === roomCode);
        if (!room || room.Capacity < participants) return false;
        return isRoomAvailable(schedule, roomCode, timeSlot, sks);
      });
  }

  if (roomCodes.length > 0) return roomCodes;
  if (allowedRooms.length > 0) return [];

  // Priority 2: Lab rooms for lab classes
  if (needsLab) {
    roomCodes = allRooms
      .filter((r) => {
        if (!LAB_ROOMS.includes(r.Code)) return false;
        if (r.Capacity < participants) return false;
        return isRoomAvailable(schedule, r.Code, timeSlot, sks);
      })
      .map((r) => r.Code);

    if (roomCodes.length > 0) return roomCodes;
  }

  // Priority 3: Non-lab rooms for non-lab classes
  if (!needsLab) {
    roomCodes = allRooms
      .filter((r) => {
        if (!NON_LAB_ROOMS.includes(r.Code)) return false;
        if (r.Capacity < participants) return false;
        return isRoomAvailable(schedule, r.Code, timeSlot, sks);
      })
      .map((r) => r.Code);

    if (roomCodes.length > 0) return roomCodes;

    // Priority 4: Overflow to lab
    roomCodes = allRooms
      .filter((r) => {
        if (!LAB_ROOMS.includes(r.Code)) return false;
        if (r.Capacity < participants) return false;
        return isRoomAvailable(schedule, r.Code, timeSlot, sks);
      })
      .map((r) => r.Code);

    return roomCodes;
  }

  // Priority 5: Any available room
  roomCodes = allRooms
    .filter((r) => {
      if (r.Capacity < participants) return false;
      return isRoomAvailable(schedule, r.Code, timeSlot, sks);
    })
    .map((r) => r.Code);

  return roomCodes;
}
