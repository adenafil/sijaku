import { normalizeOptimizationParameters } from './optimization-parameters.helper';

describe('optimization parameters helper', () => {
  it('uses only active worker repair operators as the default targeted operator list', () => {
    expect(normalizeOptimizationParameters({}).intensificationTargetedOperatorNames).toEqual([
      'Fix Lecturer Conflict',
      'Fix Room Conflict',
      'Fix Max Daily Periods',
      'Fix Room Capacity',
    ]);
  });

  it('falls back to defaults for invalid numeric and boolean values', () => {
    const normalized = normalizeOptimizationParameters({
      initialTemperature: 10,
      maxIterations: 1.5,
      coolingRate: 2,
      tabuSearchEnabled: 'yes' as unknown as boolean,
    });

    expect(normalized.initialTemperature).toBe(100000);
    expect(normalized.maxIterations).toBe(20000);
    expect(normalized.coolingRate).toBe(0.9995);
    expect(normalized.tabuSearchEnabled).toBe(true);
  });

  it('maps legacy adaptive mode to hybrid', () => {
    expect(
      normalizeOptimizationParameters({
        operatorSelectionMode: 'adaptive' as unknown as 'hybrid',
      }).operatorSelectionMode,
    ).toBe('hybrid');
  });

  it('maps legacy random mode to roulette-wheel', () => {
    expect(
      normalizeOptimizationParameters({
        operatorSelectionMode: 'random' as unknown as 'hybrid',
      }).operatorSelectionMode,
    ).toBe('roulette-wheel');
  });

  it('dedupes targeted operator names after trimming blanks', () => {
    expect(
      normalizeOptimizationParameters({
        intensificationTargetedOperatorNames: [
          'Fix Room Conflict',
          ' Fix Room Conflict ',
          '',
          'Fix Lecturer Conflict',
        ],
      }).intensificationTargetedOperatorNames,
    ).toEqual(['Fix Room Conflict', 'Fix Lecturer Conflict']);
  });
});
