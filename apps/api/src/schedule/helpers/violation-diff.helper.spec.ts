import {
  buildViolationCountMap,
  diffViolationCountMap,
  flattenViolations,
  mapViolationDiff,
} from './violation-diff.helper';

describe('violation diff helper', () => {
  it('flattens hard and soft violations while preserving type', () => {
    expect(
      flattenViolations({
        hardViolations: [
          { constraintName: 'No Room Conflict', description: 'Room conflict' },
        ],
        softViolations: [
          { constraintName: 'Preferred Room', description: 'Not preferred' },
        ],
      }),
    ).toEqual([
      {
        type: 'hard',
        constraintName: 'No Room Conflict',
        description: 'Room conflict',
      },
      {
        type: 'soft',
        constraintName: 'Preferred Room',
        description: 'Not preferred',
      },
    ]);
  });

  it('counts duplicate violations by type, constraint name, and description', () => {
    const map = buildViolationCountMap([
      {
        type: 'hard',
        constraintName: 'No Room Conflict',
        description: 'Room conflict',
      },
      {
        type: 'hard',
        constraintName: 'No Room Conflict',
        description: 'Room conflict',
      },
      {
        type: 'soft',
        constraintName: 'No Room Conflict',
        description: 'Room conflict',
      },
    ]);

    expect(map.get('hard|No Room Conflict|Room conflict')).toBe(2);
    expect(map.get('soft|No Room Conflict|Room conflict')).toBe(1);
  });

  it('returns only positive count deltas', () => {
    const source = new Map([
      ['hard|No Room Conflict|Room conflict', 3],
      ['soft|Preferred Room|Not preferred', 1],
      ['hard|Room Capacity|Too small', 1],
    ]);
    const target = new Map([
      ['hard|No Room Conflict|Room conflict', 1],
      ['soft|Preferred Room|Not preferred', 2],
      ['hard|Room Capacity|Too small', 1],
    ]);

    expect(diffViolationCountMap(source, target)).toEqual([
      { key: 'hard|No Room Conflict|Room conflict', count: 2 },
    ]);
  });

  it('maps violation diffs by severity type', () => {
    expect(
      mapViolationDiff(
        [
          { key: 'hard|No Room Conflict|Room conflict', count: 2 },
          { key: 'soft|Preferred Room|Not preferred', count: 1 },
        ],
        'soft',
      ),
    ).toEqual([
      {
        type: 'soft',
        constraintName: 'Preferred Room',
        description: 'Not preferred',
        count: 1,
      },
    ]);
  });
});
