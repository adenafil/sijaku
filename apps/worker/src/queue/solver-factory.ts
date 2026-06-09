import type { Constraint, MoveGenerator } from 'timetable-sa';
import type { TimetableState } from '../types/index.js';
import {
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  ClassTypeTime,
  MagisterManagementScheduleWindow,
  MagisterManagementSequentialClasses,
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
  Unavailability,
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
  FixProdiConflict,
} from '../moves/index.js';

const HARD_CONSTRAINTS: Constraint<TimetableState>[] = [
  new NoLecturerConflict(),
  new NoRoomConflict(),
  new RoomCapacity(),
  new NoProdiConflict(),
  new ClassTypeTime(),
  new MagisterManagementScheduleWindow(),
  new MagisterManagementSequentialClasses(),
  new SaturdayRestriction(),
  new FridayTimeRestriction(),
  new NoFridayPrayConflict(),
  new PrayerTimeStart(),
];

const SOFT_CONSTRAINTS: Constraint<TimetableState>[] = [
  new Unavailability(10),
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
    new FixProdiConflict(),
    new ChangeTimeSlotAndRoom(),
    new ChangeTimeSlot(),
    new ChangeRoom(),
    new SwapClasses(),
  ];
}
