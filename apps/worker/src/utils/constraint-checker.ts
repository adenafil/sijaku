/**
 * Constraint Checker - Unified interface for checking all timetable constraints
 *
 * This class provides a simple API to check both hard and soft constraints
 * against a TimetableState and returns structured results.
 */

import type { Constraint } from 'timetable-sa';
import type { TimetableState, ScheduleEntry } from '../types/index.js';

// Hard constraints
import {
  NoLecturerConflict,
  NoRoomConflict,
  RoomCapacity,
  NoProdiConflict,
  MaxDailyPeriods,
  ClassTypeTime,
  SaturdayRestriction,
  FridayTimeRestriction,
  NoFridayPrayConflict,
  PrayerTimeStart,
} from '../constraints/hard/index.js';

// Soft constraints
import {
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
} from '../constraints/soft/index.js';

/**
 * Represents a single constraint violation
 */
export interface Violation {
  type: 'hard' | 'soft';
  constraintName: string;
  description: string;
  entries?: ScheduleEntry[];
}

/**
 * Result of constraint checking
 */
export interface ConstraintCheckResult {
  /** True if no hard constraints are violated */
  isValid: boolean;
  /** Array of hard constraint violations */
  hardViolations: Violation[];
  /** Array of soft constraint violations */
  softViolations: Violation[];
  /** Overall score (0-1, where 1 is perfect) */
  score: number;
  /** Detailed scores per constraint */
  scores: Record<string, number>;
}

interface SoftConstraintWeights {
  preferredTime?: number;
  preferredRoom?: number;
  transitTime?: number;
  compactness?: number;
  prayerTimeOverlap?: number;
  eveningClassPriority?: number;
  researchDay?: number;
  overflowPenalty?: number;
  classDailyCourseLoadPreference?: number;
  dailyCampusConsistency?: number;
}

interface ConstraintCheckerOptions {
  softConstraintWeights?: SoftConstraintWeights;
}

function isConstraintCheckerOptions(
  value: SoftConstraintWeights | ConstraintCheckerOptions | undefined,
): value is ConstraintCheckerOptions {
  return Boolean(
    value &&
      Object.prototype.hasOwnProperty.call(value, 'softConstraintWeights')
  );
}

/**
 * Public utility for checking a timetable against the same hard and soft
 * constraints used by the optimizer.
 *
 * Usage:
 * ```typescript
 * const checker = new ConstraintChecker();
 * const result = checker.check(timetableState);
 *
 * if (!result.isValid) {
 *   console.log('Hard violations:', result.hardViolations);
 * }
 * ```
 */
export class ConstraintChecker {
  private hardConstraints: Array<Constraint<TimetableState> & { name: string; type: 'hard' }>;
  private softConstraints: Array<Constraint<TimetableState> & { name: string; type: 'soft'; weight?: number }>;

  /**
   * Create a new ConstraintChecker with all constraints
   * @param softConstraintWeights - Optional custom weights for soft constraints
   */
  constructor(
    optionsOrWeights?: SoftConstraintWeights | ConstraintCheckerOptions,
  ) {
    const options: ConstraintCheckerOptions = isConstraintCheckerOptions(optionsOrWeights)
      ? optionsOrWeights
      : { softConstraintWeights: optionsOrWeights };

    // Initialize hard constraints (weights don't apply to hard constraints)
    this.hardConstraints = [
      new NoLecturerConflict(),
      new NoRoomConflict(),
      new RoomCapacity(),
      new NoProdiConflict(),
      new MaxDailyPeriods(),
      new ClassTypeTime(),
      new SaturdayRestriction(),
      new FridayTimeRestriction(),
      new NoFridayPrayConflict(),
      new PrayerTimeStart(),
    ];

    // Initialize soft constraints with configurable weights
    const weights = options.softConstraintWeights ?? {};
    this.softConstraints = [
      new PreferredTime(weights.preferredTime ?? 10),
      new PreferredRoom(weights.preferredRoom ?? 10),
      new TransitTime(weights.transitTime ?? 5),
      new Compactness(weights.compactness ?? 15),
      new PrayerTimeOverlap(weights.prayerTimeOverlap ?? 20),
      new EveningClassPriority(weights.eveningClassPriority ?? 20),
      new ResearchDay(weights.researchDay ?? 10),
      new OverflowPenalty(weights.overflowPenalty ?? 10),
      new ClassDailyCourseLoadPreference(weights.classDailyCourseLoadPreference ?? 35),
      new DailyCampusConsistency(weights.dailyCampusConsistency ?? 15),
    ];
  }

  /**
   * Check all constraints against a timetable state
   * @param state - The TimetableState to check
   * @returns ConstraintCheckResult with violations and scores
   */
  check(state: TimetableState): ConstraintCheckResult {
    const hardViolations: Violation[] = [];
    const softViolations: Violation[] = [];
    const scores: Record<string, number> = {};

    let hardScoreSum = 0;
    let softScoreSum = 0;

    // Check hard constraints
    for (const constraint of this.hardConstraints) {
      const score = constraint.evaluate(state);
      scores[constraint.name] = score;
      hardScoreSum += score;

      // Get detailed violations
      const violations = (constraint as any).getViolations?.(state) ?? [];
      for (const description of violations) {
        hardViolations.push({
          type: 'hard',
          constraintName: constraint.name,
          description,
        });
      }
    }

    // Check soft constraints
    for (const constraint of this.softConstraints) {
      const score = constraint.evaluate(state);
      scores[constraint.name] = score;
      softScoreSum += score;

      // Get detailed violations
      const violations = (constraint as any).getViolations?.(state) ?? [];
      for (const description of violations) {
        softViolations.push({
          type: 'soft',
          constraintName: constraint.name,
          description,
        });
      }
    }

    // Calculate overall scores
    const hardCount = this.hardConstraints.length;
    const softCount = this.softConstraints.length;

    const hardAvg = hardCount > 0 ? hardScoreSum / hardCount : 1;
    const softAvg = softCount > 0 ? softScoreSum / softCount : 1;

    // Overall score: hard constraints weighted more heavily
    // If any hard constraint fails significantly, score drops dramatically
    const overallScore = hardAvg * 0.7 + softAvg * 0.3;

    return {
      isValid: hardViolations.length === 0,
      hardViolations,
      softViolations,
      score: overallScore,
      scores,
    };
  }

  /**
   * Check only hard constraints (faster when soft constraints don't matter)
   * @param state - The TimetableState to check
   * @returns Pick of ConstraintCheckResult with hard constraint info only
   */
  checkHardOnly(state: TimetableState): Pick<ConstraintCheckResult, 'isValid' | 'hardViolations' | 'scores'> {
    const hardViolations: Violation[] = [];
    const scores: Record<string, number> = {};
    let hardScoreSum = 0;

    for (const constraint of this.hardConstraints) {
      const score = constraint.evaluate(state);
      scores[constraint.name] = score;
      hardScoreSum += score;

      const violations = (constraint as any).getViolations?.(state) ?? [];
      for (const description of violations) {
        hardViolations.push({
          type: 'hard',
          constraintName: constraint.name,
          description,
        });
      }
    }

    const hardAvg = this.hardConstraints.length > 0 ? hardScoreSum / this.hardConstraints.length : 1;

    return {
      isValid: hardViolations.length === 0,
      hardViolations,
      scores: { ...scores, _overall: hardAvg },
    };
  }

  /**
   * Check only soft constraints
   * @param state - The TimetableState to check
   * @returns Pick of ConstraintCheckResult with soft constraint info only
   */
  checkSoftOnly(state: TimetableState): Pick<ConstraintCheckResult, 'softViolations' | 'score' | 'scores'> {
    const softViolations: Violation[] = [];
    const scores: Record<string, number> = {};
    let softScoreSum = 0;

    for (const constraint of this.softConstraints) {
      const score = constraint.evaluate(state);
      scores[constraint.name] = score;
      softScoreSum += score;

      const violations = (constraint as any).getViolations?.(state) ?? [];
      for (const description of violations) {
        softViolations.push({
          type: 'soft',
          constraintName: constraint.name,
          description,
        });
      }
    }

    const softAvg = this.softConstraints.length > 0 ? softScoreSum / this.softConstraints.length : 1;

    return {
      softViolations,
      score: softAvg,
      scores: { ...scores, _overall: softAvg },
    };
  }

  /**
   * Get list of all constraint names
   * @returns Object with hard and soft constraint names
   */
  getConstraintNames(): { hard: string[]; soft: string[] } {
    return {
      hard: this.hardConstraints.map(c => c.name),
      soft: this.softConstraints.map(c => c.name),
    };
  }
}
