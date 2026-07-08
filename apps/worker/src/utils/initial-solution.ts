/**
 * Generate initial timetable solution using greedy algorithm
 * VERSI DETERMINISTIC - dengan seed support
 */

import type {
  TimetableState,
  ScheduleEntry,
  TimetableInput,
  TimeSlot,
  OptimizationPlacementIssueDraft,
} from '../types/index.js';
import {
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  initializeTimeSlots,
  calculateEndTime,
  timeToMinutes,
  hasClassOverlap,
  hasProdiOverlap,
  wouldViolateMagisterManagementSequence,
  filterSlotsBySchedulePolicy,
  isMagisterManagementRestrictedClass,
  isSaturdayAllowedForProdi,
  isStartingDuringPrayerTime,
  isValidGenericClassTypeWindow,
  isValidMagisterManagementScheduleWindow,
  normalizeProdiValues,
  isValidFridayStartTime,
  normalizeAllowedRooms,
  partitionRoomsByWhitelist,
} from './index.js';
import {
  auditAudienceGroupFeasibility,
  diagnoseInitialPlacementFailure,
} from './initial-solution-diagnostics.js';
import fs from 'fs';

type PlacementReason = 'strict' | 'fallback_non_whitelist' | 'fallback_capacity_overflow' | 'forced_min_violation';

type RoomCandidate = {
  Code: string;
  Type: string;
  Capacity: number;
};

type ForcePlacementEvaluation = {
  totalHardViolations: number;
  timingViolationCount: number;
  sequenceGapViolationFlag: 0 | 1;
  audienceConflictCount: number;
  lecturerConflictCount: number;
  roomConflictCount: number;
  roomCapacityViolationFlag: 0 | 1;
  labMismatchFlag: 0 | 1;
  nonWhitelistFlag: 0 | 1;
  capacityPreferenceScore: number;
  slotOrder: number;
  roomCode: string;
  violationSummary: string[];
  categorySummary: Array<'timing' | 'audience' | 'lecturer' | 'room' | 'capacity' | 'lab' | 'whitelist'>;
};

type CandidateSlot = {
  slot: TimeSlot;
  endTime: string;
  prayerTimeAdded: number;
};

const MAGISTER_MANAGEMENT_DAY_ORDER = new Map([
  ['Thursday', 0],
  ['Friday', 1],
  ['Saturday', 2],
]);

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

function formatClassName(classReq: TimetableInput['classes'][number]): string {
  return String(classReq.Kelas || 'A');
}

function formatProdi(prodi: string[] | string | undefined): string | null {
  if (Array.isArray(prodi)) {
    return prodi.length > 0 ? prodi.join(', ') : null;
  }
  return prodi || null;
}

function buildPlacementIssue(
  classReq: TimetableInput['classes'][number],
  issue: Omit<OptimizationPlacementIssueDraft, 'courseCode' | 'courseName' | 'className'>,
): OptimizationPlacementIssueDraft {
  return {
    ...issue,
    courseCode: classReq.Kode_Matakuliah,
    courseName: classReq.Mata_Kuliah || 'Unknown',
    className: formatClassName(classReq),
  };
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
  const start1 = timeToMinutes(entry.timeSlot.startTime);
  const end1 = timeToMinutes(entry.timeSlot.endTime);

  for (const existing of schedule) {
    // Same day check
    if (entry.timeSlot.day !== existing.timeSlot.day) continue;

    // Time overlap check
    const start2 = timeToMinutes(existing.timeSlot.startTime);
    const end2 = timeToMinutes(existing.timeSlot.endTime);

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
    if (hasProdiOverlap(entry.prodi, existing.prodi) && hasClassOverlap(entry.class, existing.class)) {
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

function supportsLabRequirement(room: RoomCandidate, needsLab: boolean): boolean {
  return !needsLab || room.Type.toLowerCase().includes('lab');
}

function hasTimeOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

function isValidClassTypeTime(startTime: string, classType: string): boolean {
  return isValidGenericClassTypeWindow(startTime, classType);
}

function getForcePlacementRoomPool(rooms: RoomCandidate[], needsLab: boolean): RoomCandidate[] {
  if (!needsLab) {
    return rooms;
  }

  const labRooms = rooms.filter((room) => supportsLabRequirement(room, true));
  return labRooms.length > 0 ? labRooms : rooms;
}

function compareForcePlacementEvaluations(
  left: ForcePlacementEvaluation,
  right: ForcePlacementEvaluation,
): number {
  const leftTuple = [
    left.totalHardViolations,
    left.timingViolationCount,
    left.sequenceGapViolationFlag,
    left.audienceConflictCount,
    left.lecturerConflictCount,
    left.roomConflictCount,
    left.roomCapacityViolationFlag,
    left.labMismatchFlag,
    left.nonWhitelistFlag,
    left.capacityPreferenceScore,
    left.slotOrder,
  ];
  const rightTuple = [
    right.totalHardViolations,
    right.timingViolationCount,
    right.sequenceGapViolationFlag,
    right.audienceConflictCount,
    right.lecturerConflictCount,
    right.roomConflictCount,
    right.roomCapacityViolationFlag,
    right.labMismatchFlag,
    right.nonWhitelistFlag,
    right.capacityPreferenceScore,
    right.slotOrder,
  ];

  for (let index = 0; index < leftTuple.length; index += 1) {
    const difference = leftTuple[index]! - rightTuple[index]!;
    if (difference !== 0) {
      return difference;
    }
  }

  return left.roomCode.localeCompare(right.roomCode);
}

function buildMagisterManagementCandidateEntry(
  classReq: TimetableInput['classes'][number],
  lecturerCodes: string[],
  prodi: string[],
  classType: string,
  sks: number,
  participants: number,
  needsLab: boolean,
  allowedRooms: string[],
  slot: TimeSlot,
  endTime: string,
  prayerTimeAdded: number,
): ScheduleEntry {
  return {
    classId: classReq.Kode_Matakuliah,
    className: classReq.Mata_Kuliah || 'Unknown',
    class: classReq.Kelas || 'A',
    prodi,
    lecturers: lecturerCodes,
    allowedRooms,
    room: '__MM_SEQUENCE__',
    timeSlot: {
      period: slot.period,
      day: slot.day,
      startTime: slot.startTime,
      endTime,
    },
    sks,
    needsLab,
    participants,
    classType,
    prayerTimeAdded,
    isOverflowToLab: false,
  };
}

function compareMagisterManagementCandidateSlots(
  left: CandidateSlot,
  right: CandidateSlot,
  schedule: ScheduleEntry[],
  classReq: TimetableInput['classes'][number],
  lecturerCodes: string[],
  prodi: string[],
  classType: string,
  sks: number,
  participants: number,
  needsLab: boolean,
  allowedRooms: string[],
): number {
  const rankSlot = (candidate: CandidateSlot): [number, number, number, number] => {
    const candidateEntry = buildMagisterManagementCandidateEntry(
      classReq,
      lecturerCodes,
      prodi,
      classType,
      sks,
      participants,
      needsLab,
      allowedRooms,
      candidate.slot,
      candidate.endTime,
      candidate.prayerTimeAdded,
    );
    const relatedEntries = schedule.filter((existing) =>
      existing.timeSlot.day === candidate.slot.day
      && hasProdiOverlap(existing.prodi, prodi)
      && hasClassOverlap(existing.class, classReq.Kelas || 'A'),
    );

    const bucket = relatedEntries.length === 0
      ? 1
      : (wouldViolateMagisterManagementSequence(schedule, candidateEntry) ? 2 : 0);

    return [
      bucket,
      bucket === 1 ? timeToMinutes(candidate.slot.startTime) : (MAGISTER_MANAGEMENT_DAY_ORDER.get(candidate.slot.day) ?? 99),
      bucket === 1 ? (MAGISTER_MANAGEMENT_DAY_ORDER.get(candidate.slot.day) ?? 99) : timeToMinutes(candidate.slot.startTime),
      candidate.slot.period,
    ];
  };

  const leftRank = rankSlot(left);
  const rightRank = rankSlot(right);

  for (let index = 0; index < leftRank.length; index += 1) {
    const difference = leftRank[index]! - rightRank[index]!;
    if (difference !== 0) {
      return difference;
    }
  }

  return 0;
}

function evaluateForcePlacement(
  schedule: ScheduleEntry[],
  prodi: string[],
  classGroups: string[],
  lecturerCodes: string[],
  sks: number,
  participants: number,
  needsLab: boolean,
  classType: string,
  allowedRooms: string[],
  slot: TimeSlot,
  endTime: string,
  room: RoomCandidate,
  slotOrder: number,
): ForcePlacementEvaluation {
  const startMinutes = timeToMinutes(slot.startTime);
  const endMinutes = timeToMinutes(endTime);
  const violationSummary: string[] = [];
  const categorySummary = new Set<'timing' | 'audience' | 'lecturer' | 'room' | 'capacity' | 'lab' | 'whitelist'>();
  const isMagisterManagementClass = isMagisterManagementRestrictedClass(prodi);
  const candidateEntry = buildMagisterManagementCandidateEntry(
    {
      Kode_Matakuliah: '__FORCED__',
      Mata_Kuliah: '__FORCED__',
      Kelas: classGroups.join(', '),
      Prodi: prodi.join(', '),
      SKS: sks,
      Jenis: '',
      Peserta: participants,
      Lecturers: lecturerCodes.join(', '),
      Class_Type: classType,
      should_on_the_lab: needsLab ? 'yes' : 'no',
      rooms: allowedRooms.join(', '),
    },
    lecturerCodes,
    prodi,
    classType,
    sks,
    participants,
    needsLab,
    allowedRooms,
    slot,
    endTime,
    0,
  );

  if (isMagisterManagementClass && !isValidMagisterManagementScheduleWindow(slot.day, slot.startTime)) {
    violationSummary.push('magister_management_window');
    categorySummary.add('timing');
  }

  if (!isMagisterManagementClass && !isValidClassTypeTime(slot.startTime, classType)) {
    violationSummary.push('class_type');
    categorySummary.add('timing');
  }

  if (slot.day === 'Friday' && !isValidFridayStartTime(slot.startTime)) {
    violationSummary.push('friday_start');
    categorySummary.add('timing');
  }

  if (slot.day === 'Friday' && overlapsFridayPrayerWindow(slot.startTime, endTime)) {
    violationSummary.push('friday_prayer_overlap');
    categorySummary.add('timing');
  }

  if (isStartingDuringPrayerTime(slot.startTime, slot.day)) {
    violationSummary.push('prayer_time_start');
    categorySummary.add('timing');
  }

  const sequenceGapViolationFlag: 0 | 1 = isMagisterManagementClass
    && wouldViolateMagisterManagementSequence(schedule, candidateEntry)
      ? 1
      : 0;
  if (sequenceGapViolationFlag) {
    violationSummary.push('magister_management_sequence_gap');
    categorySummary.add('timing');
  }

  if (slot.day === 'Saturday' && !isSaturdayAllowedForProdi(prodi)) {
    violationSummary.push('saturday_restriction');
    categorySummary.add('timing');
  }

  let audienceConflictCount = 0;
  let lecturerConflictCount = 0;
  let roomConflictCount = 0;

  for (const existing of schedule) {
    if (existing.timeSlot.day !== slot.day) {
      continue;
    }

    const existingStart = timeToMinutes(existing.timeSlot.startTime);
    const existingEnd = timeToMinutes(existing.timeSlot.endTime);
    if (!hasTimeOverlap(startMinutes, endMinutes, existingStart, existingEnd)) {
      continue;
    }

    if (hasProdiOverlap(prodi, existing.prodi) && hasClassOverlap(classGroups, existing.class)) {
      audienceConflictCount += 1;
    }

    if (lecturerCodes.some((lecturer) => existing.lecturers.includes(lecturer))) {
      lecturerConflictCount += 1;
    }

    if (existing.room === room.Code) {
      roomConflictCount += 1;
    }
  }

  if (audienceConflictCount > 0) {
    violationSummary.push(`audience_conflict:${audienceConflictCount}`);
    categorySummary.add('audience');
  }

  if (lecturerConflictCount > 0) {
    violationSummary.push(`lecturer_conflict:${lecturerConflictCount}`);
    categorySummary.add('lecturer');
  }

  if (roomConflictCount > 0) {
    violationSummary.push(`room_conflict:${roomConflictCount}`);
    categorySummary.add('room');
  }

  const roomCapacityViolationFlag: 0 | 1 = room.Capacity < participants ? 1 : 0;
  if (roomCapacityViolationFlag) {
    violationSummary.push(`capacity_overflow:${participants - room.Capacity}`);
    categorySummary.add('capacity');
  }

  const labMismatchFlag: 0 | 1 = needsLab && !supportsLabRequirement(room, true) ? 1 : 0;
  if (labMismatchFlag) {
    violationSummary.push('lab_mismatch');
    categorySummary.add('lab');
  }

  const nonWhitelistFlag: 0 | 1 = allowedRooms.length > 0 && !allowedRooms.includes(room.Code) ? 1 : 0;
  if (nonWhitelistFlag) {
    violationSummary.push('non_whitelist_room');
    categorySummary.add('whitelist');
  }

  const timingViolationCount = violationSummary.filter((label) =>
    ['class_type', 'magister_management_window', 'magister_management_sequence_gap', 'friday_start', 'friday_prayer_overlap', 'prayer_time_start', 'saturday_restriction'].includes(label),
  ).length;

  return {
    totalHardViolations:
      timingViolationCount
      + audienceConflictCount
      + lecturerConflictCount
      + roomConflictCount
      + roomCapacityViolationFlag,
    timingViolationCount,
    sequenceGapViolationFlag,
    audienceConflictCount,
    lecturerConflictCount,
    roomConflictCount,
    roomCapacityViolationFlag,
    labMismatchFlag,
    nonWhitelistFlag,
    capacityPreferenceScore:
      roomCapacityViolationFlag === 0
        ? room.Capacity - participants
        : participants - room.Capacity,
    slotOrder,
    roomCode: room.Code,
    violationSummary,
    categorySummary: [...categorySummary],
  };
}

export function evaluateForcePlacementForTesting(
  schedule: ScheduleEntry[],
  prodi: string[],
  classGroups: string[],
  lecturerCodes: string[],
  sks: number,
  participants: number,
  needsLab: boolean,
  classType: string,
  allowedRooms: string[],
  slot: TimeSlot,
  endTime: string,
  room: RoomCandidate,
  slotOrder: number,
): ForcePlacementEvaluation {
  return evaluateForcePlacement(
    schedule,
    prodi,
    classGroups,
    lecturerCodes,
    sks,
    participants,
    needsLab,
    classType,
    allowedRooms,
    slot,
    endTime,
    room,
    slotOrder,
  );
}

function buildScheduleEntry(
  classReq: TimetableInput['classes'][number],
  lecturerCodes: string[],
  prodi: string[],
  sks: number,
  participants: number,
  needsLab: boolean,
  classType: string,
  allowedRooms: string[],
  slot: TimeSlot,
  endTime: string,
  prayerTimeAdded: number,
  room: RoomCandidate,
  placementReason: PlacementReason,
): ScheduleEntry {
  const nonWhitelistFallback = allowedRooms.length > 0 && !allowedRooms.includes(room.Code);
  const roomCapacityOverflow = room.Capacity < participants;

  return {
    classId: classReq.Kode_Matakuliah,
    className: classReq.Mata_Kuliah || 'Unknown',
    class: classReq.Kelas || 'A',
    prodi,
    lecturers: lecturerCodes,
    allowedRooms,
    room: room.Code,
    timeSlot: {
      period: slot.period,
      day: slot.day,
      startTime: slot.startTime,
      endTime,
    },
    sks,
    needsLab,
    participants,
    classType,
    prayerTimeAdded,
    isOverflowToLab: false,
    usedRoomWhitelistFallback:
      placementReason === 'fallback_non_whitelist'
      || (placementReason === 'forced_min_violation' && nonWhitelistFallback),
    hasRoomCapacityOverflow:
      placementReason === 'fallback_capacity_overflow'
      || (placementReason === 'forced_min_violation' && roomCapacityOverflow),
    initialPlacementMode: placementReason,
  };
}

function selectStrictRooms(
  rooms: RoomCandidate[],
  participants: number,
  needsLab: boolean,
  allowedRooms: string[],
): RoomCandidate[] {
  const suitableRooms = rooms.filter((room) => {
    if (room.Capacity < participants) return false;
    return supportsLabRequirement(room, needsLab);
  });

  if (suitableRooms.length === 0) {
    return [];
  }

  const { preferred } = partitionRoomsByWhitelist(
    { allowedRooms },
    suitableRooms,
    (room) => room.Code,
  );

  return preferred;
}

function selectFallbackRooms(
  rooms: RoomCandidate[],
  participants: number,
  needsLab: boolean,
  allowedRooms: string[],
): Array<{ room: RoomCandidate; reason: PlacementReason }> {
  const compatibleRooms = rooms.filter((room) => supportsLabRequirement(room, needsLab));

  if (compatibleRooms.length === 0) {
    return [];
  }

  const sufficientRooms = compatibleRooms
    .filter((room) => room.Capacity >= participants)
    .sort((left, right) => left.Capacity - right.Capacity);

  if (sufficientRooms.length > 0) {
    return sufficientRooms.map((room) => ({
      room,
      reason: allowedRooms.includes(room.Code) ? 'strict' : 'fallback_non_whitelist',
    }));
  }

  return [...compatibleRooms]
    .sort((left, right) => right.Capacity - left.Capacity)
    .map((room) => ({
      room,
      reason: 'fallback_capacity_overflow' as const,
    }));
}

function buildGreedyCandidateSlots(
  classType: string,
  prodi: string[],
  sks: number,
): CandidateSlot[] {
  let slots = filterSlotsBySchedulePolicy(
    [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE],
    classType,
    prodi,
  );

  if (!isSaturdayAllowedForProdi(prodi)) {
    slots = slots.filter((slot) => slot.day !== 'Saturday');
  }

  const candidates: CandidateSlot[] = [];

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

    candidates.push({
      slot,
      endTime: calc.endTime,
      prayerTimeAdded: calc.prayerTimeAdded,
    });
  }

  return candidates;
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
  const placementIssues: OptimizationPlacementIssueDraft[] = [];
  const availableTimeSlots: TimeSlot[] = [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE];

  console.log(`\nGenerating initial solution for ${classes.length} classes...`);
  if (config.randomize) {
    console.log(`   🔀 Randomization enabled (seed: ${seed}) - shuffling class order`);
  }

  const feasibilityAudit = auditAudienceGroupFeasibility(data);
  for (const warning of feasibilityAudit.warnings) {
    console.warn(
      `  ⚠️  Structural audience infeasibility: ${warning.group} [${warning.prodiLabel}] ${warning.classType} demand=${warning.demandCount} classes, maximum non-overlapping supply=${warning.maximumPlacements}`,
    );
  }

  let successCount = 0;
  let failCount = 0;
  let strictPlacementCount = 0;
  let fallbackPlacementCount = 0;
  let forcePlacementCount = 0;

  // Shuffle classes if randomization is enabled for diverse starting points
  const classesToPlace = config.randomize ? shuffleArray(classes, seed) : classes;

  for (const classReq of classesToPlace) {    
    

    // Extract lecturer codes
    const lecturerCodes = (classReq.Lecturers || '')
      .split(',')
      .map((code) => code.trim())
      .filter(Boolean);

    if (lecturerCodes.length === 0) {
      console.warn(`  ⚠️  Skipping ${classReq.Kode_Matakuliah}: No lecturers on class ${classReq.Mata_Kuliah}`);
      placementIssues.push(buildPlacementIssue(classReq, {
        type: 'UNSCHEDULED',
        severity: 'BLOCKER',
        prodi: formatProdi(classReq.Prodi),
        classType: classReq.Class_Type?.toLowerCase() || null,
        lecturerCodes: [],
        reason: 'Kelas tidak dijadwalkan karena tidak memiliki dosen.',
        details: {
          source: 'initial_solution',
          missingLecturers: true,
        },
      }));
      failCount++;
      continue;
    }

    // Get class properties
    const participants = classReq.Peserta || 30;
    const needsLab = classReq.should_on_the_lab?.toLowerCase() === 'yes';
    const classType = classReq.Class_Type?.toLowerCase() || 'pagi';
    const prodi = normalizeProdiValues(classReq.Prodi || 'Unknown');
    const sks = classReq.SKS || 3;
    const allowedRooms = normalizeAllowedRooms(classReq.rooms);
    const classGroups = Array.isArray(classReq.Kelas)
      ? classReq.Kelas.map((value) => String(value).trim()).filter(Boolean)
      : String(classReq.Kelas || 'A').split(',').map((value) => value.trim()).filter(Boolean);

    const slots = buildGreedyCandidateSlots(classType, prodi, sks);
    if (isMagisterManagementRestrictedClass(prodi)) {
      slots.sort((left, right) =>
        compareMagisterManagementCandidateSlots(
          left,
          right,
          schedule,
          classReq,
          lecturerCodes,
          prodi,
          classType,
          sks,
          participants,
          needsLab,
          allowedRooms,
        ),
      );
    }
    const strictRooms = selectStrictRooms(rooms, participants, needsLab, allowedRooms);
    const fallbackRooms = selectFallbackRooms(rooms, participants, needsLab, allowedRooms);

    // Try to find a valid slot and room
    let placed = false;

    for (const slotCandidate of slots) {
      const { slot, endTime, prayerTimeAdded } = slotCandidate;

      for (const strictRoom of strictRooms) {
        const strictEntry = buildScheduleEntry(
          classReq,
          lecturerCodes,
          prodi,
          sks,
          participants,
          needsLab,
          classType,
          allowedRooms,
          slot,
          endTime,
          prayerTimeAdded,
          strictRoom,
          'strict',
        );

        if (isMagisterManagementRestrictedClass(prodi) && wouldViolateMagisterManagementSequence(schedule, strictEntry)) {
          continue;
        }

        if (!hasConflict(strictEntry, schedule)) {
          schedule.push(strictEntry);
          placed = true;
          successCount++;
          strictPlacementCount++;
          break;
        }
      }

      if (placed) {
        break;
      }

      for (const fallback of fallbackRooms) {
        const fallbackEntry = buildScheduleEntry(
          classReq,
          lecturerCodes,
          prodi,
          sks,
          participants,
          needsLab,
          classType,
          allowedRooms,
          slot,
          endTime,
          prayerTimeAdded,
          fallback.room,
          fallback.reason,
        );

        if (isMagisterManagementRestrictedClass(prodi) && wouldViolateMagisterManagementSequence(schedule, fallbackEntry)) {
          continue;
        }

        if (hasConflict(fallbackEntry, schedule)) {
          continue;
        }

        schedule.push(fallbackEntry);
        placed = true;
        successCount++;

        if (fallback.reason === 'strict') {
          strictPlacementCount++;
        } else {
          fallbackPlacementCount++;
          placementIssues.push(buildPlacementIssue(classReq, {
            type: 'ROOM_FALLBACK',
            severity: 'WARNING',
            prodi: formatProdi(prodi),
            classType,
            lecturerCodes,
            roomCode: fallback.room.Code,
            day: slot.day,
            startTime: slot.startTime,
            endTime,
            reason:
              fallback.reason === 'fallback_non_whitelist'
                ? 'Kelas ditempatkan di ruangan di luar whitelist.'
                : 'Kelas ditempatkan di ruangan dengan kapasitas kurang.',
            details: {
              source: 'initial_solution',
              placementMode: fallback.reason,
              allowedRooms,
              roomCapacity: fallback.room.Capacity,
              participants,
            },
          }));
          const fallbackNotes = [
            fallback.reason === 'fallback_non_whitelist' ? 'non-whitelist room' : null,
            fallback.reason === 'fallback_capacity_overflow'
              ? `undersized room ${fallback.room.Code} (${fallback.room.Capacity}/${participants})`
              : null,
          ].filter(Boolean).join(', ');

          console.warn(
            `  ↪️  Fallback placed ${classReq.Kode_Matakuliah} [${classReq.Kelas || 'A'} | ${prodi.join(', ')}] in ${fallback.room.Code}${fallbackNotes ? ` (${fallbackNotes})` : ''}`,
          );
        }

        break;
      }

      if (placed) {
        break;
      }
    }

    if (!placed) {
      const forcedSlots: TimeSlot[] = [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE];
      const candidateRooms = getForcePlacementRoomPool(rooms, needsLab);
      let bestForcedCandidate:
        | {
          entry: ScheduleEntry;
          evaluation: ForcePlacementEvaluation;
        }
        | null = null;

      for (let slotIndex = 0; slotIndex < forcedSlots.length; slotIndex += 1) {
        const slot = forcedSlots[slotIndex]!;
        const calc = calculateEndTime(slot.startTime, sks, slot.day);

        for (const room of candidateRooms) {
          const forcedEntry = buildScheduleEntry(
            classReq,
            lecturerCodes,
            prodi,
            sks,
            participants,
            needsLab,
            classType,
            allowedRooms,
            slot,
            calc.endTime,
            calc.prayerTimeAdded,
            room,
            'forced_min_violation',
          );
          const evaluation = evaluateForcePlacement(
            schedule,
            prodi,
            classGroups,
            lecturerCodes,
            sks,
            participants,
            needsLab,
            classType,
            allowedRooms,
            slot,
            calc.endTime,
            room,
            slotIndex,
          );

          forcedEntry.initialViolationSummary = evaluation.violationSummary;

          if (!bestForcedCandidate || compareForcePlacementEvaluations(evaluation, bestForcedCandidate.evaluation) < 0) {
            bestForcedCandidate = {
              entry: forcedEntry,
              evaluation,
            };
          }
        }
      }

      if (bestForcedCandidate) {
        schedule.push(bestForcedCandidate.entry);
        placed = true;
        successCount++;
        forcePlacementCount++;
        placementIssues.push(buildPlacementIssue(classReq, {
          type: 'FORCED_PLACEMENT',
          severity: 'WARNING',
          prodi: formatProdi(prodi),
          classType,
          lecturerCodes,
          roomCode: bestForcedCandidate.entry.room,
          day: bestForcedCandidate.entry.timeSlot.day,
          startTime: bestForcedCandidate.entry.timeSlot.startTime,
          endTime: bestForcedCandidate.entry.timeSlot.endTime,
          reason: 'Kelas dipaksa masuk ke jadwal dengan pelanggaran awal minimal.',
          details: {
            source: 'initial_solution',
            totalHardViolations: bestForcedCandidate.evaluation.totalHardViolations,
            violations: bestForcedCandidate.evaluation.violationSummary,
            categories: bestForcedCandidate.evaluation.categorySummary,
            roomCapacityViolation: bestForcedCandidate.evaluation.roomCapacityViolationFlag === 1,
            nonWhitelistRoom: bestForcedCandidate.evaluation.nonWhitelistFlag === 1,
          },
        }));

        const dominantViolation = bestForcedCandidate.evaluation.violationSummary[0] ?? 'minimal_violation';
        const categories = bestForcedCandidate.evaluation.categorySummary.join(', ') || 'none';
        console.warn(
          `  ↪️  Force placed ${classReq.Kode_Matakuliah} [${classReq.Kelas || 'A'} | ${prodi.join(', ')}] in ${bestForcedCandidate.entry.room} at ${bestForcedCandidate.entry.timeSlot.day} ${bestForcedCandidate.entry.timeSlot.startTime} (dominant=${dominantViolation}, categories=${categories}, violations=${bestForcedCandidate.evaluation.violationSummary.join(', ') || 'none'})`,
        );
      } else {
        const diagnostics = diagnoseInitialPlacementFailure(data, schedule, classReq, feasibilityAudit);
        const oversubscribedNotes = diagnostics.oversubscribedGroups.length > 0
          ? `, oversubscribed=${diagnostics.oversubscribedGroups
            .map((warning) => `${warning.group}:${warning.demandCount}/${warning.maximumPlacements}`)
            .join(';')}`
          : '';

        console.warn(
          `  ⚠️  Could not place ${classReq.Kode_Matakuliah} [${classReq.Kelas || 'A'} | ${prodi.join(', ')}]: ${classReq.Mata_Kuliah} (reason=${diagnostics.failureReason}, classType=${diagnostics.classType}, lecturers=${diagnostics.lecturerCodes.join(', ') || 'none'}, compatibleRooms=${diagnostics.compatibleRoomsIgnoringCapacityCount}, capacityFitRooms=${diagnostics.sufficientCapacityRoomsCount}, strictRooms=${diagnostics.strictCompatibleRoomCount}, validSlotsBeforeRoom=${diagnostics.validSlotsBeforeRoomAssignmentCount}${oversubscribedNotes})`,
        );
        placementIssues.push(buildPlacementIssue(classReq, {
          type: 'UNSCHEDULED',
          severity: 'BLOCKER',
          prodi: formatProdi(prodi),
          classType,
          lecturerCodes,
          reason: `Kelas tidak berhasil ditempatkan oleh initial optimizer (${diagnostics.failureReason}).`,
          details: {
            source: 'initial_solution',
            failureReason: diagnostics.failureReason,
            compatibleRoomsIgnoringCapacityCount: diagnostics.compatibleRoomsIgnoringCapacityCount,
            sufficientCapacityRoomsCount: diagnostics.sufficientCapacityRoomsCount,
            strictCompatibleRoomCount: diagnostics.strictCompatibleRoomCount,
            validSlotsBeforeRoomAssignmentCount: diagnostics.validSlotsBeforeRoomAssignmentCount,
            oversubscribedGroups: diagnostics.oversubscribedGroups.map((warning) => ({
              group: warning.group,
              prodiLabel: warning.prodiLabel,
              classType: warning.classType,
              demandCount: warning.demandCount,
              maximumPlacements: warning.maximumPlacements,
            })),
          },
        }));
        failCount++;
      }
    }
  }

  console.log(`\n✅ Initial solution generated:`);
  console.log(`   Successfully placed: ${successCount}/${classes.length}`);
  console.log(`   Strict placements: ${strictPlacementCount}`);
  console.log(`   Fallback placements: ${fallbackPlacementCount}`);
  console.log(`   Force placements: ${forcePlacementCount}`);
  console.log(`   Failed placements: ${failCount}/${classes.length}\n`);

  if (config.debugOutputPath) {
    writeDebugSchedule(config.debugOutputPath, schedule);
  }

  return {
    schedule,
    availableTimeSlots,
    rooms,
    lecturers,
    placementIssues,
  };
}
