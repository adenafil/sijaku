import type { ClassRequirement, Room, ScheduleEntry, TimeSlot, TimetableInput } from '../types/index.js';
import {
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  calculateEndTime,
  filterSlotsBySchedulePolicy,
  hasClassOverlap,
  hasProdiOverlap,
  isMagisterManagementRestrictedClass,
  isSaturdayAllowedForProdi,
  isValidFridayStartTime,
  normalizeAllowedRooms,
  normalizeProdiValues,
  partitionRoomsByWhitelist,
  timeToMinutes,
  wouldViolateMagisterManagementSequence,
} from './index.js';

type RoomCandidate = Pick<Room, 'Code' | 'Type' | 'Capacity'>;

export type InitialPlacementFailureReason =
  | 'no_compatible_room'
  | 'no_conflict_free_room_for_any_valid_slot'
  | 'no_valid_timeslot_due_to_audience_conflict'
  | 'no_valid_timeslot_due_to_lecturer_conflict'
  | 'mixed_constraints'
  | 'greedy_order_miss';

export interface OversubscribedAudienceGroupWarning {
  group: string;
  prodiLabel: string;
  classType: string;
  demandCount: number;
  maximumPlacements: number;
  affectedClassSignatures: string[];
}

const MAGISTER_MANAGEMENT_AUDIENCE_GROUP = 'magister_management_window';

export interface AudienceGroupFeasibilityAudit {
  warnings: OversubscribedAudienceGroupWarning[];
  oversubscribedClassSignatures: Set<string>;
}

export interface InitialPlacementDiagnostics {
  failureReason: InitialPlacementFailureReason;
  classGroupLabel: string;
  classType: string;
  lecturerCodes: string[];
  compatibleRoomsIgnoringCapacityCount: number;
  sufficientCapacityRoomsCount: number;
  strictCompatibleRoomCount: number;
  structurallyValidSlotCount: number;
  validSlotsIgnoringAudienceCount: number;
  validSlotsIgnoringLecturerCount: number;
  validSlotsBeforeRoomAssignmentCount: number;
  strictValidSlotRoomCombinationCount: number;
  fallbackValidSlotRoomCombinationCount: number;
  oversubscribedGroups: OversubscribedAudienceGroupWarning[];
}

type PreparedClass = {
  signature: string;
  code: string;
  className: string;
  classGroups: string[];
  classGroupLabel: string;
  classType: string;
  lecturers: string[];
  prodi: string[];
  sks: number;
  participants: number;
  needsLab: boolean;
  allowedRooms: string[];
};

type SlotInterval = {
  slot: TimeSlot;
  endTime: string;
  prayerTimeAdded: number;
  startMinutes: number;
  endMinutes: number;
};

type StructuralSlotOption = {
  day: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
};

function supportsLabRequirement(room: RoomCandidate, needsLab: boolean): boolean {
  return !needsLab || room.Type.toLowerCase().includes('lab');
}

function overlapsFridayPrayerWindow(startTime: string, endTime: string): boolean {
  const prayerStart = 11 * 60 + 40;
  const prayerEnd = 13 * 60 + 10;
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  return startMinutes < prayerEnd && endMinutes >= prayerStart;
}

function normalizeClassGroups(value: string | string[]): string[] {
  const values = Array.isArray(value) ? value : String(value).split(',');
  const seen = new Set<string>();

  return values
    .map((entry) => entry.trim())
    .filter(Boolean)
    .filter((entry) => {
      const key = entry.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function buildClassSignature(classReq: ClassRequirement): string {
  const prodi = normalizeProdiValues(classReq.Prodi || 'Unknown').join('|');
  const kelas = normalizeClassGroups(classReq.Kelas || 'A').join('|');
  return [
    classReq.Kode_Matakuliah,
    kelas,
    prodi,
    (classReq.Class_Type || 'pagi').toLowerCase(),
    classReq.SKS || 3,
  ].join('::');
}

function prepareClass(classReq: ClassRequirement): PreparedClass {
  const classGroups = normalizeClassGroups(classReq.Kelas || 'A');

  return {
    signature: buildClassSignature(classReq),
    code: classReq.Kode_Matakuliah,
    className: classReq.Mata_Kuliah || 'Unknown',
    classGroups,
    classGroupLabel: classGroups.join(', '),
    classType: (classReq.Class_Type || 'pagi').toLowerCase(),
    lecturers: String(classReq.Lecturers || '')
      .split(',')
      .map((code) => code.trim())
      .filter(Boolean),
    prodi: normalizeProdiValues(classReq.Prodi || 'Unknown'),
    sks: classReq.SKS || 3,
    participants: classReq.Peserta || 30,
    needsLab: classReq.should_on_the_lab?.toLowerCase() === 'yes',
    allowedRooms: normalizeAllowedRooms(classReq.rooms),
  };
}

function hasTimeOverlap(startA: number, endA: number, startB: number, endB: number): boolean {
  return startA < endB && startB < endA;
}

function hasLecturerConflictForInterval(
  prepared: PreparedClass,
  interval: SlotInterval,
  schedule: ScheduleEntry[],
): boolean {
  return schedule.some((existing) => {
    if (existing.timeSlot.day !== interval.slot.day) return false;
    if (!prepared.lecturers.some((lecturer) => existing.lecturers.includes(lecturer))) return false;

    const existingStart = timeToMinutes(existing.timeSlot.startTime);
    const existingEnd = timeToMinutes(existing.timeSlot.endTime);
    return hasTimeOverlap(interval.startMinutes, interval.endMinutes, existingStart, existingEnd);
  });
}

function hasAudienceConflictForInterval(
  prepared: PreparedClass,
  interval: SlotInterval,
  schedule: ScheduleEntry[],
): boolean {
  return schedule.some((existing) => {
    if (existing.timeSlot.day !== interval.slot.day) return false;
    if (!hasProdiOverlap(prepared.prodi, existing.prodi)) return false;
    if (!hasClassOverlap(prepared.classGroups, existing.class)) return false;

    const existingStart = timeToMinutes(existing.timeSlot.startTime);
    const existingEnd = timeToMinutes(existing.timeSlot.endTime);
    return hasTimeOverlap(interval.startMinutes, interval.endMinutes, existingStart, existingEnd);
  });
}

function hasRoomConflictForInterval(
  roomCode: string,
  interval: SlotInterval,
  schedule: ScheduleEntry[],
): boolean {
  return schedule.some((existing) => {
    if (existing.room !== roomCode) return false;
    if (existing.timeSlot.day !== interval.slot.day) return false;

    const existingStart = timeToMinutes(existing.timeSlot.startTime);
    const existingEnd = timeToMinutes(existing.timeSlot.endTime);
    return hasTimeOverlap(interval.startMinutes, interval.endMinutes, existingStart, existingEnd);
  });
}

function hasMagisterManagementSequenceConflictForInterval(
  prepared: PreparedClass,
  interval: SlotInterval,
  schedule: ScheduleEntry[],
): boolean {
  if (!isMagisterManagementRestrictedClass(prepared.prodi)) {
    return false;
  }

  return wouldViolateMagisterManagementSequence(schedule, {
    classId: prepared.code,
    className: prepared.className,
    class: prepared.classGroups,
    prodi: prepared.prodi,
    lecturers: prepared.lecturers,
    allowedRooms: prepared.allowedRooms,
    room: '__MM_SEQUENCE__',
    timeSlot: {
      period: interval.slot.period,
      day: interval.slot.day,
      startTime: interval.slot.startTime,
      endTime: interval.endTime,
    },
    sks: prepared.sks,
    needsLab: prepared.needsLab,
    participants: prepared.participants,
    classType: prepared.classType,
    prayerTimeAdded: interval.prayerTimeAdded,
    isOverflowToLab: false,
  });
}

function getCandidateSlots(prepared: PreparedClass): SlotInterval[] {
  let slots = filterSlotsBySchedulePolicy(
    [...TIME_SLOTS_PAGI, ...TIME_SLOTS_SORE],
    prepared.classType,
    prepared.prodi,
  );

  if (!isSaturdayAllowedForProdi(prepared.prodi)) {
    slots = slots.filter((slot) => slot.day !== 'Saturday');
  }

  const intervals: SlotInterval[] = [];

  for (const slot of slots) {
    const calc = calculateEndTime(slot.startTime, prepared.sks, slot.day);

    if (slot.day === 'Friday') {
      if (!isValidFridayStartTime(slot.startTime)) {
        continue;
      }

      if (overlapsFridayPrayerWindow(slot.startTime, calc.endTime)) {
        continue;
      }
    }

    intervals.push({
      slot,
      endTime: calc.endTime,
      prayerTimeAdded: calc.prayerTimeAdded,
      startMinutes: timeToMinutes(slot.startTime),
      endMinutes: timeToMinutes(calc.endTime),
    });
  }

  return intervals;
}

function countConflictFreeRooms(
  rooms: RoomCandidate[],
  interval: SlotInterval,
  schedule: ScheduleEntry[],
): number {
  let count = 0;
  for (const room of rooms) {
    if (!hasRoomConflictForInterval(room.Code, interval, schedule)) {
      count += 1;
    }
  }
  return count;
}

function getFallbackRoomPool(prepared: PreparedClass, rooms: RoomCandidate[]): RoomCandidate[] {
  const compatibleRooms = rooms.filter((room) => supportsLabRequirement(room, prepared.needsLab));
  const sufficientRooms = compatibleRooms.filter((room) => room.Capacity >= prepared.participants);
  return sufficientRooms.length > 0 ? sufficientRooms : compatibleRooms;
}

function getStructuralSlotOptions(classReq: ClassRequirement): StructuralSlotOption[] {
  const prepared = prepareClass(classReq);
  return getCandidateSlots(prepared).map((interval) => ({
    day: interval.slot.day,
    startTime: interval.slot.startTime,
    endTime: interval.endTime,
    startMinutes: interval.startMinutes,
    endMinutes: interval.endMinutes,
  }));
}

function computeMaximumPlacements(classOptions: StructuralSlotOption[][]): number {
  const optionsByDay = new Map<string, StructuralSlotOption[]>();
  const seen = new Set<string>();

  for (const options of classOptions) {
    for (const option of options) {
      const key = `${option.day}::${option.startTime}::${option.endTime}`;
      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      const dayOptions = optionsByDay.get(option.day) ?? [];
      dayOptions.push(option);
      optionsByDay.set(option.day, dayOptions);
    }
  }

  let total = 0;

  for (const options of optionsByDay.values()) {
    options.sort((left, right) => {
      if (left.endMinutes !== right.endMinutes) {
        return left.endMinutes - right.endMinutes;
      }
      return left.startMinutes - right.startMinutes;
    });

    let lastEnd = Number.NEGATIVE_INFINITY;
    for (const option of options) {
      if (option.startMinutes < lastEnd) {
        continue;
      }

      total += 1;
      lastEnd = option.endMinutes;
    }
  }

  return total;
}

export function auditAudienceGroupFeasibility(data: TimetableInput): AudienceGroupFeasibilityAudit {
  const grouped = new Map<string, { group: string; prodiLabel: string; classType: string; classes: ClassRequirement[] }>();

  for (const classReq of data.classes) {
    const prepared = prepareClass(classReq);

    for (const prodi of prepared.prodi) {
      for (const group of prepared.classGroups) {
        const classTypeGroup = isMagisterManagementRestrictedClass(prepared.prodi)
          ? MAGISTER_MANAGEMENT_AUDIENCE_GROUP
          : prepared.classType;
        const key = `${prodi.toLowerCase()}::${group.toLowerCase()}::${classTypeGroup}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.classes.push(classReq);
          continue;
        }

        grouped.set(key, {
          group,
          prodiLabel: prodi,
          classType: classTypeGroup,
          classes: [classReq],
        });
      }
    }
  }

  const warnings: OversubscribedAudienceGroupWarning[] = [];
  const oversubscribedClassSignatures = new Set<string>();

  for (const group of grouped.values()) {
    const classOptions = group.classes.map((classReq) => getStructuralSlotOptions(classReq));
    const maximumPlacements = computeMaximumPlacements(classOptions);
    const demandCount = group.classes.length;

    if (demandCount <= maximumPlacements) {
      continue;
    }

    const affectedClassSignatures = group.classes.map((classReq) => buildClassSignature(classReq));
    for (const signature of affectedClassSignatures) {
      oversubscribedClassSignatures.add(signature);
    }

    warnings.push({
      group: group.group,
      prodiLabel: group.prodiLabel,
      classType: group.classType,
      demandCount,
      maximumPlacements,
      affectedClassSignatures,
    });
  }

  warnings.sort((left, right) => {
    const demandGap = right.demandCount - right.maximumPlacements - (left.demandCount - left.maximumPlacements);
    if (demandGap !== 0) return demandGap;
    return left.group.localeCompare(right.group);
  });

  return {
    warnings,
    oversubscribedClassSignatures,
  };
}

export function diagnoseInitialPlacementFailure(
  data: TimetableInput,
  schedule: ScheduleEntry[],
  classReq: ClassRequirement,
  audit: AudienceGroupFeasibilityAudit,
): InitialPlacementDiagnostics {
  const prepared = prepareClass(classReq);
  const compatibleRooms = data.rooms.filter((room) => supportsLabRequirement(room, prepared.needsLab));
  const sufficientCapacityRooms = compatibleRooms.filter((room) => room.Capacity >= prepared.participants);
  const { preferred: strictRooms } = partitionRoomsByWhitelist(
    { allowedRooms: prepared.allowedRooms },
    sufficientCapacityRooms,
    (room) => room.Code,
  );

  const candidateSlots = getCandidateSlots(prepared);
  const validSlotsIgnoringAudience = candidateSlots.filter(
    (interval) =>
      !hasLecturerConflictForInterval(prepared, interval, schedule)
      && !hasMagisterManagementSequenceConflictForInterval(prepared, interval, schedule),
  );
  const validSlotsIgnoringLecturer = candidateSlots.filter(
    (interval) =>
      !hasAudienceConflictForInterval(prepared, interval, schedule)
      && !hasMagisterManagementSequenceConflictForInterval(prepared, interval, schedule),
  );
  const validSlotsBeforeRoomAssignment = candidateSlots.filter(
    (interval) =>
      !hasLecturerConflictForInterval(prepared, interval, schedule)
      && !hasAudienceConflictForInterval(prepared, interval, schedule)
      && !hasMagisterManagementSequenceConflictForInterval(prepared, interval, schedule),
  );

  let strictValidSlotRoomCombinationCount = 0;
  for (const interval of validSlotsBeforeRoomAssignment) {
    strictValidSlotRoomCombinationCount += countConflictFreeRooms(strictRooms, interval, schedule);
  }

  let fallbackValidSlotRoomCombinationCount = 0;
  for (const interval of validSlotsBeforeRoomAssignment) {
    fallbackValidSlotRoomCombinationCount += countConflictFreeRooms(
      getFallbackRoomPool(prepared, data.rooms),
      interval,
      schedule,
    );
  }

  const oversubscribedGroups = audit.warnings.filter((warning) =>
    warning.affectedClassSignatures.includes(prepared.signature),
  );

  let failureReason: InitialPlacementFailureReason;
  if (compatibleRooms.length === 0) {
    failureReason = 'no_compatible_room';
  } else if (validSlotsBeforeRoomAssignment.length === 0) {
    const audienceBlocksAll = validSlotsIgnoringLecturer.length === 0 && validSlotsIgnoringAudience.length > 0;
    const lecturerBlocksAll = validSlotsIgnoringAudience.length === 0 && validSlotsIgnoringLecturer.length > 0;

    if (audienceBlocksAll) {
      failureReason = 'no_valid_timeslot_due_to_audience_conflict';
    } else if (lecturerBlocksAll) {
      failureReason = 'no_valid_timeslot_due_to_lecturer_conflict';
    } else {
      failureReason = 'mixed_constraints';
    }
  } else if (fallbackValidSlotRoomCombinationCount === 0) {
    failureReason = 'no_conflict_free_room_for_any_valid_slot';
  } else {
    failureReason = 'greedy_order_miss';
  }

  return {
    failureReason,
    classGroupLabel: prepared.classGroupLabel,
    classType: prepared.classType,
    lecturerCodes: prepared.lecturers,
    compatibleRoomsIgnoringCapacityCount: compatibleRooms.length,
    sufficientCapacityRoomsCount: sufficientCapacityRooms.length,
    strictCompatibleRoomCount: strictRooms.length,
    structurallyValidSlotCount: candidateSlots.length,
    validSlotsIgnoringAudienceCount: validSlotsIgnoringAudience.length,
    validSlotsIgnoringLecturerCount: validSlotsIgnoringLecturer.length,
    validSlotsBeforeRoomAssignmentCount: validSlotsBeforeRoomAssignment.length,
    strictValidSlotRoomCombinationCount,
    fallbackValidSlotRoomCombinationCount,
    oversubscribedGroups,
  };
}
