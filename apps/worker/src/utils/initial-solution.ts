/**
 * Generate initial timetable solution using greedy algorithm
 * VERSI DETERMINISTIC - dengan seed support
 */

import type { TimetableState, ScheduleEntry, TimetableInput, TimeSlot } from '../types/index.js';
import {
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  initializeTimeSlots,
  calculateEndTime,
  timeToMinutes,
  hasClassOverlap,
  isValidFridayStartTime,
  normalizeAllowedRooms,
  partitionRoomsByWhitelist,
} from './index.js';
import fs from 'fs';

/**
 * Configuration for greedy initial solution.
 */
export interface GreedyConfig {
  /** Enable randomization by shuffling class order before placement */
  randomize?: boolean;
  /** Optional seed for deterministic shuffling (default: Date.now()) */
  seed?: number;
  /** Optional JSON output path for local debugging; omitted in queue runtime. */
  debugOutputPath?: string;
}

function writeDebugSchedule(path: string, schedule: ScheduleEntry[]): void {
  fs.writeFileSync(path, JSON.stringify(schedule, null, 2));
}

/**
 * Creates a deterministic pseudo-random number generator based on the
 * Mulberry32 algorithm.
 *
 * This helper is used by `shuffleArray()` so randomized class ordering can
 * be reproduced when the same `seed` is provided to
 * `generateInitialSolution(...)`.
 *
 * The returned function yields floating-point values in the range
 * `[0, 1)`, matching the shape expected from `Math.random()`.
 *
 * Reference:
 * https://github.com/cprosche/mulberry32
 *
 * @param seed Initial 32-bit seed value used to derive the deterministic
 * random sequence.
 * @returns A `Math.random()`-compatible function that produces the same
 * sequence for the same seed.
 *
 * @example
 * const random = createSeededRandom(12345);
 * random();
 * // => deterministic value in [0, 1)
 *
 * @example
 * const randomA = createSeededRandom(42);
 * const randomB = createSeededRandom(42);
 * randomA() === randomB();
 * // => true
 *
 * @example
 * const shuffled = shuffleArray(classes, 12345);
 * // => uses createSeededRandom(12345) internally to keep class
 * // order reproducible across runs
 */
function createSeededRandom(seed: number): () => number {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Returns a shuffled copy of an array using the Fisher-Yates algorithm.
 *
 * In this worker, the function is used to randomize class placement order
 * before `generateInitialSolution(...)` runs its greedy scheduling pass.
 * That matters because greedy placement is order-sensitive: changing the
 * order of `classes` can produce a different initial timetable.
 *
 * When `seed` is provided, the shuffle becomes deterministic through
 * `createSeededRandom(seed)`, which makes randomized runs reproducible for
 * debugging, profiling, and result comparison. Without a seed, the function
 * falls back to `Math.random()`.
 *
 * Reference:
 * https://github.com/JDSherbert/Fisher-Yates-Shuffle/blob/main/TypeScript/Shuffle.ts
 *
 * @typeParam T Item type contained in the array.
 * @param array Source array to shuffle. The input array is not mutated.
 * @param seed Optional seed for deterministic shuffling.
 * @returns A new array containing the same items in shuffled order.
 *
 * @example
 * const shuffled = shuffleArray(classes, 12345);
 * // => deterministic class order for generateInitialSolution(...),
 * // useful when config.randomize is enabled
 *
 * @example
 * const classesToPlace = config.randomize ? shuffleArray(classes, seed) : classes;
 * // => exact usage pattern in generateInitialSolution(...)
 *
 * @example
 * shuffleArray(["IF101", "IF102", "IF103"]);
 * // => returns a shuffled copy, leaving the original array unchanged
 */
function shuffleArray<T>(array: T[], seed?: number): T[] {
  const shuffled = [...array];
  const random = seed !== undefined ? createSeededRandom(seed) : Math.random;
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
}

/**
 * Check if a new entry conflicts with existing schedule
 */
function hasConflict(entry: ScheduleEntry, schedule: ScheduleEntry[]): boolean {
  for (const existing of schedule) {
    // Same day check
    if (entry.timeSlot.day !== existing.timeSlot.day) continue;

    // Time overlap check
    const calc1 = calculateEndTime(entry.timeSlot.startTime, entry.sks, entry.timeSlot.day);
    const calc2 = calculateEndTime(existing.timeSlot.startTime, existing.sks, existing.timeSlot.day);

    const start1 = timeToMinutes(entry.timeSlot.startTime);
    const end1 = timeToMinutes(calc1.endTime);
    const start2 = timeToMinutes(existing.timeSlot.startTime);
    const end2 = timeToMinutes(calc2.endTime);

    const timeOverlap = start1 < end2 && start2 < end1;
    if (!timeOverlap) continue;

    // Check conflicts
    // 1. Room conflict
    if (entry.room === existing.room) return true;

    // 2. Lecturer conflict
    for (const lecturer of entry.lecturers) {
      if (existing.lecturers.includes(lecturer)) return true;
    }

    // 3. Prodi/Class conflict
    if (entry.prodi === existing.prodi && hasClassOverlap(entry.class, existing.class)) {
      return true;
    }
  }

  return false;
}

function overlapsFridayPrayerWindow(startTime: string, endTime: string): boolean {
  const prayerStart = 11 * 60 + 40;
  const prayerEnd = 13 * 60 + 10;
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  return startMinutes < prayerEnd && endMinutes >= prayerStart;
}

/**
 * Builds a feasible starting timetable using deterministic greedy placement.
 *
 * The worker runtime must not write debug artifacts by default; pass
 * `debugOutputPath` only from local scripts that intentionally persist the
 * generated schedule for inspection.
 */
export function generateInitialSolution(data: TimetableInput, config: GreedyConfig = {}): TimetableState {
  const { rooms, lecturers, classes } = data;
  const seed = config.seed ?? Date.now();

  // Initialize default time slots
  initializeTimeSlots();

  const schedule: ScheduleEntry[] = [];
  const availableTimeSlots: TimeSlot[] = [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE];

  console.log(`\nGenerating initial solution for ${classes.length} classes...`);
  if (config.randomize) {
    console.log(`   🔀 Randomization enabled (seed: ${seed}) - shuffling class order`);
  }

  let successCount = 0;
  let failCount = 0;

  // Shuffle classes if randomization is enabled for diverse starting points
  const classesToPlace = config.randomize ? shuffleArray(classes, seed) : classes;

  for (const classReq of classesToPlace) {    
    

    // Extract lecturer codes
    const lecturerCodes: string[] = [];
    if (classReq.Kode_Dosen1) lecturerCodes.push(classReq.Kode_Dosen1);
    if (classReq.Kode_Dosen2) lecturerCodes.push(classReq.Kode_Dosen2);
    if (classReq.Kode_Dosen_Prodi_Lain1) lecturerCodes.push(classReq.Kode_Dosen_Prodi_Lain1);
    if (classReq.Kode_Dosen_Prodi_Lain2) lecturerCodes.push(classReq.Kode_Dosen_Prodi_Lain2);

    if (lecturerCodes.length === 0) {
      console.warn(`  ⚠️  Skipping ${classReq.Kode_Matakuliah}: No lecturers on class ${classReq.Mata_Kuliah}`);
      failCount++;
      continue;
    }

    // Get class properties
    const participants = classReq.Peserta || 30;
    const needsLab = classReq.should_on_the_lab?.toLowerCase() === 'yes';
    const classType = classReq.Class_Type?.toLowerCase() || 'pagi';
    const prodi = classReq.Prodi || 'Unknown';
    const sks = classReq.SKS || 3;
    const allowedRooms = normalizeAllowedRooms(classReq.rooms);

    // Filter time slots
    let slots = classType === 'sore' ? [...TIME_SLOTS_SORE] : [...TIME_SLOTS_PAGI];

    // Filter Saturday for non-Magister Manajemen
    const isMM = prodi.toLowerCase().includes('magister manajemen');
    if (!isMM) {
      slots = slots.filter(s => s.day !== 'Saturday');
    }

    // Try to find a valid slot and room
    let placed = false;

    for (const slot of slots) {
      const calc = calculateEndTime(slot.startTime, sks, slot.day);

      if (slot.day === 'Friday') {
        if (!isValidFridayStartTime(slot.startTime)) {
          continue;
        }

        if (overlapsFridayPrayerWindow(slot.startTime, calc.endTime)) {
          continue;
        }
      }

      // Find suitable rooms
      const suitableRooms = rooms.filter(room => {
        // Check capacity
        if (room.Capacity < participants) return false;

        // Check if lab requirement matches
        if (needsLab && !room.Type.toLowerCase().includes('lab')) return false;

        return true;
      });

      if (suitableRooms.length === 0) continue;

      const { preferred, fallback } = partitionRoomsByWhitelist(
        { allowedRooms },
        suitableRooms,
        (candidateRoom) => candidateRoom.Code,
      );
      const prioritizedRooms = preferred.length > 0 ? preferred : fallback;
      if (prioritizedRooms.length === 0) continue;

      // Try each suitable room until find one without conflict
      let roomPlaced = false;

      for (const room of prioritizedRooms) {
        // Create schedule entry
        const entry: ScheduleEntry = {
          classId: classReq.Kode_Matakuliah,
          className: classReq.Mata_Kuliah || 'Unknown',
          class: classReq.Kelas || 'A',
          prodi: prodi,
          lecturers: lecturerCodes,
          allowedRooms,
          room: room.Code,
          timeSlot: {
            period: slot.period,
            day: slot.day,
            startTime: slot.startTime,
            endTime: calc.endTime,
          },
          sks: sks,
          needsLab: needsLab,
          participants: participants,
          classType: classType,
          prayerTimeAdded: calc.prayerTimeAdded,
          isOverflowToLab: false,
        };

        // Check if this placement causes conflict
        if (!hasConflict(entry, schedule)) {
          schedule.push(entry);
          placed = true;
          roomPlaced = true;
          successCount++;
          break; // Found valid room, break room loop
        }
      }

      if (roomPlaced) break; // Found valid slot+room, break slot loop
    }

    if (!placed) {
      console.warn(`  ⚠️  Could not place ${classReq.Kode_Matakuliah}: ${classReq.Mata_Kuliah}`);
      failCount++;
    }
  }

  console.log(`\n✅ Initial solution generated:`);
  console.log(`   Successfully placed: ${successCount}/${classes.length}`);
  console.log(`   Failed to place: ${failCount}/${classes.length}\n`);

  if (config.debugOutputPath) {
    writeDebugSchedule(config.debugOutputPath, schedule);
  }

  return {
    schedule,
    availableTimeSlots,
    rooms,
    lecturers,
  };
}
