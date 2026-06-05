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
  SaturdayRestriction,
  FridayTimeRestriction,
  PrayerTimeStart,
} from "./src/constraints/hard/index.js";

export {
  // Soft constraints
  PreferredTime,
  PreferredRoom,
  TransitTime,
  Compactness,
  PrayerTimeOverlap,
  EveningClassPriority,
  ResearchDay,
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
