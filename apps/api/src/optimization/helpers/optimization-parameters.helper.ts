import { OptimizationParamsDto } from '../dto/optimization.dto';

type CanonicalOperatorSelectionMode = 'hybrid' | 'roulette-wheel';

export interface NormalizedOptimizationParameters {
  initialTemperature: number;
  minTemperature: number;
  coolingRate: number;
  maxIterations: number;
  hardConstraintWeight: number;
  reheatingThreshold: number;
  reheatingFactor: number;
  maxReheats: number;
  tabuSearchEnabled: boolean;
  tabuTenure: number;
  maxTabuListSize: number;
  aspirationEnabled: boolean;
  enableIntensification: boolean;
  intensificationIterations: number;
  maxIntensificationAttempts: number;
  intensificationStagnationLimit: number;
  intensificationStartTemperatureMode: 'phase1-end' | 'initial-reset';
  intensificationStartTempMultiplier: number;
  intensificationStartTempCapRatio: number;
  intensificationUseTabu: boolean;
  intensificationTargetedOperatorNames: string[];
  intensificationTargetedSelectionRate: number;
  intensificationEarlyStopNoBestImproveIterations: number;
  intensificationBudgetFractionOfMaxIterations: number;
  operatorSelectionMode: CanonicalOperatorSelectionMode;
}

const DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES = [
  'Fix Friday Prayer Conflict',
  'Swap Friday with Non-Friday',
  'Fix Lecturer Conflict',
  'Fix Room Conflict',
  'Fix Max Daily Periods',
  'Fix Room Capacity',
] as const;

const DEFAULT_OPTIMIZATION_PARAMETERS: NormalizedOptimizationParameters = {
  initialTemperature: 100000,
  minTemperature: 0.0000001,
  coolingRate: 0.9995,
  maxIterations: 20000,
  hardConstraintWeight: 100000,
  reheatingThreshold: 500,
  reheatingFactor: 150,
  maxReheats: 10,
  tabuSearchEnabled: true,
  tabuTenure: 50,
  maxTabuListSize: 1000,
  aspirationEnabled: true,
  enableIntensification: false,
  intensificationIterations: 2000,
  maxIntensificationAttempts: 3,
  intensificationStagnationLimit: 300,
  intensificationStartTemperatureMode: 'phase1-end',
  intensificationStartTempMultiplier: 1.0,
  intensificationStartTempCapRatio: 1.0,
  intensificationUseTabu: true,
  intensificationTargetedOperatorNames: [
    ...DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  ],
  intensificationTargetedSelectionRate: 0.7,
  intensificationEarlyStopNoBestImproveIterations: 800,
  intensificationBudgetFractionOfMaxIterations: 0.25,
  operatorSelectionMode: 'hybrid',
};

function resolveNumber(
  value: unknown,
  fallback: number,
  options: { min?: number; max?: number; strictGreaterThanMin?: boolean } = {},
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }

  if (options.min !== undefined) {
    if (
      options.strictGreaterThanMin ? value <= options.min : value < options.min
    ) {
      return fallback;
    }
  }

  if (options.max !== undefined && value > options.max) {
    return fallback;
  }

  return value;
}

function resolveInteger(
  value: unknown,
  fallback: number,
  options: { min?: number; max?: number } = {},
): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return fallback;
  }

  if (options.min !== undefined && value < options.min) {
    return fallback;
  }

  if (options.max !== undefined && value > options.max) {
    return fallback;
  }

  return value;
}

function resolveBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeTargetedOperatorNames(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const sanitized = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);

  return Array.from(new Set(sanitized));
}

function normalizeOperatorSelectionMode(
  value: unknown,
): CanonicalOperatorSelectionMode {
  if (value === 'adaptive') {
    return 'hybrid';
  }

  if (value === 'random') {
    return 'roulette-wheel';
  }

  if (value === 'hybrid' || value === 'roulette-wheel') {
    return value;
  }

  return DEFAULT_OPTIMIZATION_PARAMETERS.operatorSelectionMode;
}

/**
 * Normalizes user-provided optimization parameters into the canonical worker
 * payload, falling back to safe defaults and translating legacy operator modes.
 */
export function normalizeOptimizationParameters(
  parameters?: OptimizationParamsDto,
): NormalizedOptimizationParameters {
  const raw = parameters ?? {};
  const targetedOperatorNames = sanitizeTargetedOperatorNames(
    raw.intensificationTargetedOperatorNames,
  );

  return {
    initialTemperature: resolveNumber(
      raw.initialTemperature,
      DEFAULT_OPTIMIZATION_PARAMETERS.initialTemperature,
      { min: 1000 },
    ),
    minTemperature: resolveNumber(
      raw.minTemperature,
      DEFAULT_OPTIMIZATION_PARAMETERS.minTemperature,
      { min: 0.0000001 },
    ),
    coolingRate: resolveNumber(
      raw.coolingRate,
      DEFAULT_OPTIMIZATION_PARAMETERS.coolingRate,
      { min: 0.9, max: 0.9999 },
    ),
    maxIterations: resolveInteger(
      raw.maxIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxIterations,
      { min: 1000, max: 1000000 },
    ),
    hardConstraintWeight: resolveNumber(
      raw.hardConstraintWeight,
      DEFAULT_OPTIMIZATION_PARAMETERS.hardConstraintWeight,
      { min: 1000 },
    ),
    reheatingThreshold: resolveInteger(
      raw.reheatingThreshold,
      DEFAULT_OPTIMIZATION_PARAMETERS.reheatingThreshold,
      { min: 100 },
    ),
    reheatingFactor: resolveNumber(
      raw.reheatingFactor,
      DEFAULT_OPTIMIZATION_PARAMETERS.reheatingFactor,
      { strictGreaterThanMin: true, min: 1 },
    ),
    maxReheats: resolveInteger(
      raw.maxReheats,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxReheats,
      { min: 1, max: 50 },
    ),
    tabuSearchEnabled: resolveBoolean(
      raw.tabuSearchEnabled,
      DEFAULT_OPTIMIZATION_PARAMETERS.tabuSearchEnabled,
    ),
    tabuTenure: resolveInteger(
      raw.tabuTenure,
      DEFAULT_OPTIMIZATION_PARAMETERS.tabuTenure,
      { min: 10 },
    ),
    maxTabuListSize: resolveInteger(
      raw.maxTabuListSize,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxTabuListSize,
      { min: 100 },
    ),
    aspirationEnabled: resolveBoolean(
      raw.aspirationEnabled,
      DEFAULT_OPTIMIZATION_PARAMETERS.aspirationEnabled,
    ),
    enableIntensification: resolveBoolean(
      raw.enableIntensification,
      DEFAULT_OPTIMIZATION_PARAMETERS.enableIntensification,
    ),
    intensificationIterations: resolveInteger(
      raw.intensificationIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationIterations,
      { min: 500 },
    ),
    maxIntensificationAttempts: resolveInteger(
      raw.maxIntensificationAttempts,
      DEFAULT_OPTIMIZATION_PARAMETERS.maxIntensificationAttempts,
      { min: 1 },
    ),
    intensificationStagnationLimit: resolveInteger(
      raw.intensificationStagnationLimit,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationStagnationLimit,
      { min: 1 },
    ),
    intensificationStartTemperatureMode:
      raw.intensificationStartTemperatureMode === 'initial-reset'
        ? 'initial-reset'
        : 'phase1-end',
    intensificationStartTempMultiplier: resolveNumber(
      raw.intensificationStartTempMultiplier,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationStartTempMultiplier,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationStartTempCapRatio: resolveNumber(
      raw.intensificationStartTempCapRatio,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationStartTempCapRatio,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationUseTabu: resolveBoolean(
      raw.intensificationUseTabu,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationUseTabu,
    ),
    intensificationTargetedOperatorNames:
      targetedOperatorNames.length > 0
        ? targetedOperatorNames
        : [
            ...DEFAULT_OPTIMIZATION_PARAMETERS.intensificationTargetedOperatorNames,
          ],
    intensificationTargetedSelectionRate: resolveNumber(
      raw.intensificationTargetedSelectionRate,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationTargetedSelectionRate,
      { min: 0, max: 1 },
    ),
    intensificationEarlyStopNoBestImproveIterations: resolveInteger(
      raw.intensificationEarlyStopNoBestImproveIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationEarlyStopNoBestImproveIterations,
      { min: 1 },
    ),
    intensificationBudgetFractionOfMaxIterations: resolveNumber(
      raw.intensificationBudgetFractionOfMaxIterations,
      DEFAULT_OPTIMIZATION_PARAMETERS.intensificationBudgetFractionOfMaxIterations,
      { strictGreaterThanMin: true, min: 0, max: 1 },
    ),
    operatorSelectionMode: normalizeOperatorSelectionMode(
      raw.operatorSelectionMode,
    ),
  };
}
