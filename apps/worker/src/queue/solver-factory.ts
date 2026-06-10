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
  MaxDailyPeriods,
  Unavailability,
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

export interface ActiveSoftConstraintWeights {
  unavailability?: number;
  dailyCampusConsistency?: number;
  maxDailyPeriods?: number;
}

export function buildHardConstraints(): Constraint<TimetableState>[] {
  return [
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
}

export function buildSoftConstraints(
  weights: ActiveSoftConstraintWeights = {},
): Constraint<TimetableState>[] {
  return [
    new Unavailability(weights.unavailability ?? 10),
    new DailyCampusConsistency(weights.dailyCampusConsistency ?? 15),
    new MaxDailyPeriods(weights.maxDailyPeriods ?? 25),
  ];
}

export function buildConstraints(): Constraint<TimetableState>[] {
  return [
    ...buildHardConstraints(),
    ...buildSoftConstraints(),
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
