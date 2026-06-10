import { normalizeOptimizationParameters } from './optimization-parameters.helper';
import {
  getOptimizationPresetParameters,
  OptimizationPreset,
} from './optimization-preset.helper';

describe('optimization parameters helper', () => {
  it('uses only active worker repair operators as the default targeted operator list', () => {
    expect(normalizeOptimizationParameters({}).intensificationTargetedOperatorNames).toEqual([
      'Fix Lecturer Conflict',
      'Fix Room Conflict',
      'Fix Room Capacity',
      'Fix Prodi Conflict',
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

  it('stores a normalized legacy logInterval when provided', () => {
    expect(normalizeOptimizationParameters({ logInterval: 750 }).logInterval).toBe(
      750,
    );
  });

  it('resolves FAST preset parameters from the backend matrix', () => {
    expect(getOptimizationPresetParameters(OptimizationPreset.FAST)).toEqual({
      initialTemperature: 100000,
      minTemperature: 0.0000001,
      coolingRate: 0.9995,
      maxIterations: 20_000,
      hardConstraintWeight: 100000,
      reheatingThreshold: 500,
      reheatingFactor: 150,
      maxReheats: 10,
      tabuSearchEnabled: false,
      tabuTenure: 50,
      maxTabuListSize: 1000,
      aspirationEnabled: true,
      enableIntensification: false,
      logInterval: 500,
    });
  });

  it('resolves MEDIUM and SLOW preset parameters from the backend matrix', () => {
    expect(getOptimizationPresetParameters(OptimizationPreset.MEDIUM)).toMatchObject({
      maxIterations: 60_000,
      reheatingThreshold: 50_000_000,
      reheatingFactor: 2,
      maxReheats: 20,
      logInterval: 1_000,
      tabuSearchEnabled: true,
      tabuTenure: 5_000,
      maxTabuListSize: 10_000,
      aspirationEnabled: true,
    });
    expect(getOptimizationPresetParameters(OptimizationPreset.SLOW)).toMatchObject({
      maxIterations: 100_000,
      reheatingThreshold: 500,
      reheatingFactor: 2,
      maxReheats: 20,
      logInterval: 2_000,
      tabuSearchEnabled: true,
      tabuTenure: 5_000,
      maxTabuListSize: 10_000,
      aspirationEnabled: true,
    });
  });
});
