/**
 * Soft constraints for university course timetabling
 *
 * These are preferences - violations are penalized but allowed
 */

export {
  Unavailability,
  clearPreferredTimeCache,
  getPreferredTimeCacheStats,
} from './PreferredTime.js';
export { Compactness } from './Compactness.js';
export { PrayerTimeOverlap } from './PrayerTimeOverlap.js';
export { EveningClassPriority } from './EveningClassPriority.js';
export { OverflowPenalty } from './OverflowPenalty.js';
export { ClassDailyCourseLoadPreference } from './ClassDailyCourseLoadPreference.js';
export { DailyCampusConsistency } from './DailyCampusConsistency.js';
export { MaxDailyPeriods } from './MaxDailyPeriods.js';
