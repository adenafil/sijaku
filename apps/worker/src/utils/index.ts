/**
 * Utility functions for timetabling example
 */

export {
  timeToMinutes,
  minutesToTime,
  calculateEndTime,
  getPrayerTimeOverlap,
  isValidFridayStartTime,
  isStartingDuringPrayerTime,
} from './time.js';

export {
  isRoomAvailable,
  getAvailableRooms,
} from './room-availability.js';

export {
  normalizeAllowedRooms,
  partitionRoomsByWhitelist,
  pickRoomWithWhitelistPriority,
} from './room-whitelist.js';

export {
  normalizeClassValues,
  hasClassOverlap,
} from './class-helper.js';

export {
  normalizeProdiValues,
  hasProdiOverlap,
  formatProdiLabel,
  buildProdiDayKeys,
  isSaturdayAllowedForProdi,
  isMagisterManagementRestrictedClass,
  isValidMagisterManagementScheduleWindow,
  getMandatoryBreakMinutesBetween,
  getMagisterManagementEffectiveGapMinutes,
  collectMagisterManagementSequenceViolations,
  wouldViolateMagisterManagementSequence,
  type MagisterManagementSequenceViolation,
  isValidGenericClassTypeWindow,
  isValidSchedulePolicyTimeSlot,
  filterSlotsBySchedulePolicy,
} from './prodi-helper.js';

export {
  PRAYER_TIMES,
  BREAK_WINDOWS,
  ACTIVE_BREAK_DAYS,
  getBreakWindowsForDay,
  isTimeInsideBreakWindow,
  findOverlappingBreaks,
} from './prayer-times.js';

export {
  LAB_ROOMS,
  NON_LAB_ROOMS,
} from './room-constants.js';

export {
  DAYS,
  TIME_SLOTS_PAGI,
  TIME_SLOTS_SORE,
  TIME_SLOTS,
  initializeTimeSlots,
} from './timeslot-generator.js';

export {
  getValidTimeSlots,
  getValidTimeSlotsWithPriority,
  getValidTimeSlotsWithIndexes,
  getValidTimeSlotAndRoomCombinations,
  getValidTimeSlotAndRoomCombinationsWithPriority,
  isTimeSlotValid,
} from './slot-validator.js';

export {
  TimeCache,
  EndTimeCache,
  PrayerOverlapCache,
  clearAllCaches,
  getCacheStats,
} from './cache.js';

export {
  groupScheduleByKey,
  sortEntriesByStartTime,
  getEndTimeInMinutes,
  hasTimeOverlap,
  startsAfterEnd,
} from './constraint-helpers.js';

export {
  buildLecturerDayIndex,
  buildRoomDayIndex,
  buildProdiDayIndex,
  buildAllIndexes,
  hasConflictInSortedRanges,
  findConflictsInSortedRanges,
  type TimeRange,
  type ScheduleIndexes,
} from './index-builders.js';

export {
  ConstraintChecker,
  type Violation,
  type ConstraintCheckResult,
} from './constraint-checker.js';
