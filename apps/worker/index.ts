/**
 * @sijaku/worker - Worker package for schedule optimization
 *
 * Public package API consumed by other workspace apps, especially the API app.
 * This barrel exports types, constraints, and utilities only; it is not the
 * BullMQ worker runtime entrypoint.
 */

// Export types
export type {
  ScheduleEntry,
  TimetableState,
  Room,
  Lecturer,
  TimeSlot,
} from "./src/types/index.js";

// Export constraints
export {
  // Hard constraints
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  NoFridayPrayConflict,
  ClassTypeTime,
  MagisterManagementScheduleWindow,
  MagisterManagementSequentialClasses,
  SaturdayRestriction,
  FridayTimeRestriction,
  PrayerTimeStart,
} from "./src/constraints/hard/index.js";

export {
  // Soft constraints
  Unavailability,
  Compactness,
  PrayerTimeOverlap,
  EveningClassPriority,
  OverflowPenalty,
  ClassDailyCourseLoadPreference,
  DailyCampusConsistency,
  MaxDailyPeriods,
} from "./src/constraints/soft/index.js";

// Export utilities
export {
  ConstraintChecker,
  type Violation,
  type ConstraintCheckResult,
} from "./src/utils/constraint-checker.js";
