/**
 * Type definitions for University Course Timetabling example
 */

export type {
  Room,
  Lecturer,
  ClassRequirement,
  TimeSlot,
  TimeSlotGenerationConfig,
  PrayerTime,
  TimetableInput,
} from './Domain.js';

export type {
  ScheduleEntry,
  TimetableState,
  OptimizationPlacementIssueDraft,
  OptimizationPlacementIssueSeverity,
  OptimizationPlacementIssueType,
} from './State.js';
