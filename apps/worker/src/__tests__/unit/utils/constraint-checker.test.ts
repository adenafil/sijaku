import { describe, expect, test } from 'bun:test';
import { buildConstraints } from '../../../queue/solver-factory.js';
import { ConstraintChecker } from '../../../utils/constraint-checker.js';

describe('ConstraintChecker', () => {
  test('uses the same active constraint set as the solver factory', () => {
    const checker = new ConstraintChecker();
    const names = checker.getConstraintNames();
    const constraints = buildConstraints();

    expect(names.hard).toEqual(
      constraints
        .filter((constraint) => constraint.type === 'hard')
        .map((constraint) => constraint.name),
    );
    expect(names.soft).toEqual(
      constraints
        .filter((constraint) => constraint.type === 'soft')
        .map((constraint) => constraint.name),
    );
  });

  test('only exposes active soft constraints and ignores obsolete weight keys', () => {
    const checker = new ConstraintChecker({
      unavailability: 4,
      dailyCampusConsistency: 5,
      maxDailyPeriods: 6,
      compactness: 7,
      prayerTimeOverlap: 8,
      eveningClassPriority: 9,
      overflowPenalty: 10,
      classDailyCourseLoadPreference: 11,
    });

    expect(checker.getConstraintNames().soft).toEqual([
      'Lecturer Unavailability',
      'Daily Campus Consistency',
      'Max Daily Periods',
    ]);
    expect(checker.getConstraintNames().soft).not.toContain('Compactness');
    expect(checker.getConstraintNames().soft).not.toContain('Prayer Time Overlap');
    expect(checker.getConstraintNames().soft).not.toContain('Evening Class Priority');
    expect(checker.getConstraintNames().soft).not.toContain('Overflow Penalty');
    expect(checker.getConstraintNames().soft).not.toContain('Class Daily Course Load Preference');
  });
});
