import { describe, expect, test } from 'bun:test';
import {
  buildConstraints,
  buildHardConstraints,
  buildMoveGenerators,
  buildSoftConstraints,
} from '../../../queue/solver-factory.js';

describe('solver factory metadata', () => {
  test('exposes stable keys for hard constraints with active repair operators', () => {
    const hardConstraints = buildConstraints().filter((constraint) => constraint.type === 'hard');
    const keyedHardConstraints = new Map(
      hardConstraints.map((constraint) => [constraint.name, constraint.key]),
    );

    expect(keyedHardConstraints.get('No Lecturer Conflict')).toBe('no_lecturer_conflict');
    expect(keyedHardConstraints.get('No Room Conflict')).toBe('no_room_conflict');
    expect(keyedHardConstraints.get('Room Capacity')).toBe('room_capacity');
    expect(keyedHardConstraints.get('No Prodi Conflict')).toBe('no_prodi_conflict');
    expect(keyedHardConstraints.get('Magister Management Schedule Window')).toBe('magister_management_schedule_window');
    expect(keyedHardConstraints.get('Magister Management Sequential Classes')).toBe('magister_management_sequential_classes');
  });

  test('includes the daily campus consistency soft constraint in active solver constraints', () => {
    const constraintNames = buildConstraints().map((constraint) => constraint.name);

    expect(constraintNames).toContain('Lecturer Unavailability');
    expect(constraintNames).toContain('Daily Campus Consistency');
    expect(constraintNames).toContain('Max Daily Periods');
    expect(constraintNames).toContain('Evening Class Priority');
  });

  test('registers max daily periods as a soft constraint', () => {
    const softConstraints = buildConstraints().filter((constraint) => constraint.type === 'soft');

    expect(softConstraints.map((constraint) => constraint.name)).toContain('Max Daily Periods');
  });

  test('builds evening class priority with fixed weight 100', () => {
    const eveningConstraint = buildSoftConstraints().find(
      (constraint) => constraint.name === 'Evening Class Priority',
    );

    expect(eveningConstraint).toBeDefined();
    expect(eveningConstraint?.weight).toBe(100);
  });

  test('buildConstraints matches the combined active hard and soft builders', () => {
    const combinedNames = buildConstraints().map((constraint) => constraint.name);
    const explicitNames = [
      ...buildHardConstraints().map((constraint) => constraint.name),
      ...buildSoftConstraints().map((constraint) => constraint.name),
    ];

    expect(combinedNames).toEqual(explicitNames);
  });

  test('matches active repair operators to stable hard-constraint metadata', () => {
    const moveMetadata = new Map(
      buildMoveGenerators().map((move) => [
        move.name,
        {
          targetConstraintTypes: move.targetConstraintTypes,
          targetConstraintKeys: move.targetConstraintKeys,
        },
      ]),
    );

    expect(moveMetadata.get('Fix Lecturer Conflict')).toEqual({
      targetConstraintTypes: ['hard'],
      targetConstraintKeys: ['no_lecturer_conflict'],
    });
    expect(moveMetadata.get('Fix Room Conflict')).toEqual({
      targetConstraintTypes: ['hard'],
      targetConstraintKeys: ['no_room_conflict'],
    });
    expect(moveMetadata.get('Fix Room Capacity')).toEqual({
      targetConstraintTypes: ['hard'],
      targetConstraintKeys: ['room_capacity'],
    });
    expect(moveMetadata.get('Fix Prodi Conflict')).toEqual({
      targetConstraintTypes: ['hard'],
      targetConstraintKeys: ['no_prodi_conflict'],
    });

    expect(moveMetadata.has('Fix Max Daily Periods')).toBe(false);

    expect(moveMetadata.get('Change Time Slot')).toEqual({
      targetConstraintTypes: undefined,
      targetConstraintKeys: undefined,
    });
  });
});
