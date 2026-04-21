/**
 * Move operator: Swap time slots and/or rooms between two classes
 *
 * UPDATED: Temperature-dependent swap behavior
 * - High temp (>10000): Prefer full swaps (both time+room) for exploration
 * - Low temp (<1000): Prefer targeted swaps (just time OR room) for exploitation
 */

import type { MoveGenerator } from '../../../src/index.js';
import type { TimetableState } from '../types/index.js';
import {
  calculateEndTime,
  canUseExclusiveRoom,
  canUseFallbackRoom,
} from '../utils/index.js';

export class SwapClasses implements MoveGenerator<TimetableState> {
  name = 'Swap Classes';

  private isLabRoom(state: TimetableState, roomCode: string): boolean {
    const room = state.rooms.find((r) => r.Code === roomCode);
    return room ? room.Type.toLowerCase().includes('lab') : false;
  }

  private getValidRoomCodesForEntry(
    state: TimetableState,
    entryIndex: number,
    targetDay: string,
    targetStartTime: string,
    targetEndTime: string,
  ): string[] {
    const entry = state.schedule[entryIndex]!;
    return state.rooms
      .filter((room) => {
        if (room.Capacity < entry.participants) return false;
        if (entry.needsLab && !room.Type.toLowerCase().includes('lab')) return false;
        if (!canUseExclusiveRoom(room.Code, entry.className, entry.prodi)) return false;

        const hasConflict = state.schedule.some((other, otherIndex) => {
          if (otherIndex === entryIndex) return false;
          if (other.room !== room.Code) return false;
          if (other.timeSlot.day !== targetDay) return false;
          return targetStartTime < other.timeSlot.endTime && targetEndTime > other.timeSlot.startTime;
        });
        return !hasConflict;
      })
      .map((room) => room.Code);
  }

  private canUseRoomWithWhitelistFallback(
    state: TimetableState,
    entryIndex: number,
    candidateRoomCode: string,
    targetDay: string,
    targetStartTime: string,
    targetEndTime: string,
  ): boolean {
    const entry = state.schedule[entryIndex]!;
    const validRoomCodes = this.getValidRoomCodesForEntry(
      state,
      entryIndex,
      targetDay,
      targetStartTime,
      targetEndTime,
    );

    if (!validRoomCodes.includes(candidateRoomCode)) {
      return false;
    }

    return canUseFallbackRoom(entry, candidateRoomCode, validRoomCodes);
  }

  canApply(state: TimetableState): boolean {
    return state.schedule.length >= 2;
  }

  generate(state: TimetableState, temperature: number): TimetableState {
    // SA engine already clones state, so we work directly on the passed state
    if (state.schedule.length < 2) {
      return state;
    }

    // Pick two random classes
    const idx1 = Math.floor(Math.random() * state.schedule.length);
    let idx2 = Math.floor(Math.random() * state.schedule.length);

    while (idx2 === idx1) {
      idx2 = Math.floor(Math.random() * state.schedule.length);
    }

    const entry1 = state.schedule[idx1]!;
    const entry2 = state.schedule[idx2]!;

    // Temperature-dependent swap type selection
    let swapType: 'time' | 'room' | 'both';
    
    if (temperature > 10000) {
      // HIGH TEMPERATURE: Prefer full swaps for maximum exploration
      const rand = Math.random();
      if (rand < 0.5) {
        swapType = 'both';  // 50% full swap
      } else if (rand < 0.75) {
        swapType = 'time';  // 25% time only
      } else {
        swapType = 'room';  // 25% room only
      }
    } else if (temperature > 1000) {
      // MEDIUM TEMPERATURE: Balanced
      const rand = Math.random();
      if (rand < 0.33) {
        swapType = 'both';
      } else if (rand < 0.66) {
        swapType = 'time';
      } else {
        swapType = 'room';
      }
    } else {
      // LOW TEMPERATURE: Prefer targeted swaps for fine-tuning
      const rand = Math.random();
      if (rand < 0.2) {
        swapType = 'both';  // 20% full swap
      } else if (rand < 0.6) {
        swapType = 'time';  // 40% time only (more precise)
      } else {
        swapType = 'room';  // 40% room only (more precise)
      }
    }

    if (swapType === 'time' || swapType === 'both') {
      // Swap time slots
      const tempTimeSlot = { ...entry1.timeSlot };
      entry1.timeSlot = { ...entry2.timeSlot };
      entry2.timeSlot = tempTimeSlot;

      // Recalculate end times based on each class's SKS
      const calc1 = calculateEndTime(entry1.timeSlot.startTime, entry1.sks, entry1.timeSlot.day);
      const calc2 = calculateEndTime(entry2.timeSlot.startTime, entry2.sks, entry2.timeSlot.day);

      entry1.timeSlot.endTime = calc1.endTime;
      entry1.prayerTimeAdded = calc1.prayerTimeAdded;

      entry2.timeSlot.endTime = calc2.endTime;
      entry2.prayerTimeAdded = calc2.prayerTimeAdded;
    }

    if (swapType === 'room' || swapType === 'both') {
      const entry1CanUseEntry2Room = this.canUseRoomWithWhitelistFallback(
        state,
        idx1,
        entry2.room,
        entry1.timeSlot.day,
        entry1.timeSlot.startTime,
        entry1.timeSlot.endTime,
      );
      const entry2CanUseEntry1Room = this.canUseRoomWithWhitelistFallback(
        state,
        idx2,
        entry1.room,
        entry2.timeSlot.day,
        entry2.timeSlot.startTime,
        entry2.timeSlot.endTime,
      );

      if (entry1CanUseEntry2Room && entry2CanUseEntry1Room) {
        // Swap rooms
        const tempRoom = entry1.room;
        entry1.room = entry2.room;
        entry2.room = tempRoom;

        entry1.isOverflowToLab = !entry1.needsLab && this.isLabRoom(state, entry1.room);
        entry2.isOverflowToLab = !entry2.needsLab && this.isLabRoom(state, entry2.room);
      }
    }

    return state;
  }
}
