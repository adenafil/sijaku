import type { Constraint, MoveGenerator } from 'timetable-sa';
import type { TimetableState } from '../types/index.js';
import {
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  ClassTypeTime,
  SaturdayRestriction,
  FridayTimeRestriction,
  NoFridayPrayConflict,
  PrayerTimeStart,
} from '../constraints/hard/index.js';
import {
  Compactness,
  EveningClassPriority,
  MaxDailyPeriods,
  OverflowPenalty,
  PrayerTimeOverlap,
  PreferredRoom,
  PreferredTime,
  ResearchDay,
  TransitTime,
  ClassDailyCourseLoadPreference,
  DailyCampusConsistency,
} from '../constraints/soft/index.js';
import {
  ChangeTimeSlot,
  ChangeRoom,
  SwapClasses,
  ChangeTimeSlotAndRoom,
  FixLecturerConflict,
  FixRoomConflict,
  FixRoomCapacity,
} from '../moves/index.js';

const HARD_CONSTRAINTS: Constraint<TimetableState>[] = [
  new NoLecturerConflict(),
  new NoRoomConflict(),
  new RoomCapacity(),
  new NoProdiConflict(),
  new ClassTypeTime(),
  new SaturdayRestriction(),
  new FridayTimeRestriction(),
  new NoFridayPrayConflict(),
  new PrayerTimeStart(),
];

const SOFT_CONSTRAINTS: Constraint<TimetableState>[] = [
  new DailyCampusConsistency(15),
  new MaxDailyPeriods(),
];

export function buildConstraints(): Constraint<TimetableState>[] {
  return [
    ...HARD_CONSTRAINTS,
    ...SOFT_CONSTRAINTS,
  ];
}

export function buildMoveGenerators(): MoveGenerator<TimetableState>[] {
  return [
    new FixLecturerConflict(),
    new FixRoomConflict(),
    new FixRoomCapacity(),
    new ChangeTimeSlotAndRoom(),
    new ChangeTimeSlot(),
    new ChangeRoom(),
    new SwapClasses(),
  ];
}
