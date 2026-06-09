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
  logInterval: number;
}

const DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES = [
  'Fix Lecturer Conflict',
  'Fix Room Conflict',
  'Fix Room Capacity',
  'Fix Prodi Conflict',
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
  logInterval: 10_000,
};

/**
 * Resolves a numeric optimization parameter from raw user input.
 *
 * The function returns the provided `value` only when it is a finite number and
 * satisfies the configured range checks. Otherwise it falls back to the given
 * default value. This helper is used during optimization-parameter
 * normalization for fields such as `initialTemperature`, `coolingRate`,
 * `hardConstraintWeight`, `reheatingFactor`, and intensification ratios.
 *
 * When `strictGreaterThanMin` is enabled, the value must be strictly greater
 * than `min`; otherwise values equal to `min` are accepted.
 *
 * @param value Raw user-provided value that may or may not be a valid number.
 * @param fallback Default value to use when `value` is invalid or out of range.
 * @param options Optional numeric constraints for the accepted value.
 * @param options.min Inclusive lower bound by default.
 * @param options.max Inclusive upper bound.
 * @param options.strictGreaterThanMin When `true`, `value` must be `> min`
 * instead of `>= min`.
 * @returns A validated number or the provided fallback.
 *
 * @example
 * // Used for initialTemperature with a minimum of 1000
 * resolveNumber(250000, 100000, { min: 1000 })
 * // 250000
 *
 * @example
 * // Invalid because coolingRate must stay between 0.9 and 0.9999
 * resolveNumber(1.2, 0.9995, { min: 0.9, max: 0.9999 })
 * // 0.9995
 *
 * @example
 * // Used for reheatingFactor, which must be strictly greater than 1
 * resolveNumber(1, 150, { min: 1, strictGreaterThanMin: true })
 * // 150
 *
 * @example
 * // Used for intensificationTargetedSelectionRate, which allows 0..1
 * resolveNumber(0.7, 0.7, { min: 0, max: 1 })
 * // 0.7
 *
 * @example
 * // Non-finite and non-number values fall back
 * resolveNumber(Number.NaN, 100000, { min: 1000 })
 * // 100000
 */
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

/**
 * Resolves an integer optimization parameter from raw user input.
 *
 * The function returns the provided `value` only when it is a valid integer and
 * satisfies the configured range checks. Otherwise it falls back to the given
 * default value. This helper is used during optimization-parameter
 * normalization for fields such as `maxIterations`, `reheatingThreshold`,
 * `maxReheats`, `tabuTenure`, `maxTabuListSize`, and intensification limits.
 *
 * @param value Raw user-provided value that may or may not be a valid integer.
 * @param fallback Default value to use when `value` is invalid or out of range.
 * @param options Optional integer constraints for the accepted value.
 * @param options.min Inclusive lower bound.
 * @param options.max Inclusive upper bound.
 * @returns A validated integer or the provided fallback.
 *
 * @example
 * // Used for maxIterations, which must stay between 1000 and 1000000
 * resolveInteger(50000, 20000, { min: 1000, max: 1000000 })
 * // 50000
 *
 * @example
 * // Invalid because maxIterations cannot be below 1000
 * resolveInteger(500, 20000, { min: 1000, max: 1000000 })
 * // 20000
 *
 * @example
 * // Used for maxReheats, which must stay between 1 and 50
 * resolveInteger(10, 10, { min: 1, max: 50 })
 * // 10
 *
 * @example
 * // Used for tabuTenure, which must be at least 10
 * resolveInteger(5, 50, { min: 10 })
 * // 50
 *
 * @example
 * // Non-integer values fall back
 * resolveInteger(2000.5, 2000, { min: 500 })
 * // 2000
 */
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

/**
 * Resolves a boolean optimization parameter from raw user input.
 *
 * The function returns the provided `value` only when it is explicitly a
 * boolean. Any other input type is treated as invalid and replaced with the
 * supplied fallback. This helper is used during optimization-parameter
 * normalization for flags such as `tabuSearchEnabled`, `aspirationEnabled`,
 * `enableIntensification`, and `intensificationUseTabu`.
 *
 * @param value Raw user-provided value that may or may not be a boolean.
 * @param fallback Default value to use when `value` is not a boolean.
 * @returns A validated boolean or the provided fallback.
 *
 * @example
 * // Used for tabuSearchEnabled
 * resolveBoolean(false, true)
 * // false
 *
 * @example
 * // Used for aspirationEnabled when the user omits the field
 * resolveBoolean(undefined, true)
 * // true
 *
 * @example
 * // String values are not coerced into booleans
 * resolveBoolean('false', true)
 * // true
 *
 * @example
 * // Used for enableIntensification
 * resolveBoolean(true, false)
 * // true
 */
function resolveBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Sanitizes a raw targeted-operator list before it is merged into normalized
 * optimization parameters.
 *
 * Non-array inputs are treated as absent and return an empty array. For array
 * inputs, the helper keeps only string entries, trims surrounding whitespace,
 * drops empty results, and removes duplicates while preserving first-seen
 * order.
 *
 * @param value Unknown input that may contain targeted operator names.
 * @returns A unique, non-empty list of trimmed operator names.
 *
 * @example
 * sanitizeTargetedOperatorNames([
 *   ' Fix Room Conflict ',
 *   'Fix Lecturer Conflict',
 * ])
 * // ['Fix Room Conflict', 'Fix Lecturer Conflict']
 *
 * @example
 * sanitizeTargetedOperatorNames([
 *   'Fix Room Conflict',
 *   '',
 *   '   ',
 *   'Fix Room Conflict',
 * ])
 * // ['Fix Room Conflict']
 *
 * @example
 * sanitizeTargetedOperatorNames([
 *   'Fix Room Conflict',
 *   123,
 *   null,
 *   'Fix Lecturer Conflict',
 * ])
 * // ['Fix Room Conflict', 'Fix Lecturer Conflict']
 *
 * @example
 * sanitizeTargetedOperatorNames('Fix Room Conflict')
 * // []
 */
function sanitizeTargetedOperatorNames(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const sanitized = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);

  return Array.from(new Set(sanitized));
}

/**
 * Normalizes operator-selection mode values into the canonical worker format.
 *
 * The helper translates legacy API values to the current canonical modes used
 * by the solver configuration. Unknown or unsupported inputs fall back to the
 * repository default operator-selection mode.
 *
 * In this codebase:
 * - `'adaptive'` is mapped to `'hybrid'`
 * - `'random'` is mapped to `'roulette-wheel'`
 * - canonical values are preserved as-is
 *
 * @param value Raw operator-selection mode received from user input.
 * @returns A canonical operator-selection mode understood by the worker.
 *
 * @example
 * // Legacy mode used by older clients
 * normalizeOperatorSelectionMode('adaptive')
 * // 'hybrid'
 *
 * @example
 * // Legacy random mode is translated for the worker
 * normalizeOperatorSelectionMode('random')
 * // 'roulette-wheel'
 *
 * @example
 * // Canonical values are preserved
 * normalizeOperatorSelectionMode('hybrid')
 * // 'hybrid'
 *
 * @example
 * normalizeOperatorSelectionMode('roulette-wheel')
 * // 'roulette-wheel'
 *
 * @example
 * // Unknown values fall back to the repository default
 * normalizeOperatorSelectionMode('weighted-random')
 * // 'hybrid'
 */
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
 * Normalizes raw optimization parameters into the canonical worker payload.
 *
 * The function merges user input with repository defaults, validates numeric
 * and boolean fields through the local resolver helpers, sanitizes targeted
 * operator names, and translates legacy operator-selection modes into the
 * canonical values expected by the worker and solver layer.
 *
 * This helper is used before optimization jobs are persisted and enqueued, so
 * its output is safe to store in `optimizationResult.parameters` and forward to
 * the BullMQ worker as solver configuration.
 *
 * @param parameters Raw optimization parameters received from the API layer.
 * @returns A fully populated `NormalizedOptimizationParameters` object with
 * validated values and repo defaults for any missing or invalid fields.
 *
 * @example
 * // Missing input falls back entirely to repository defaults
 * normalizeOptimizationParameters()
 * // {
 * //   initialTemperature: 100000,
 * //   minTemperature: 0.0000001,
 * //   coolingRate: 0.9995,
 * //   maxIterations: 20000,
 * //   hardConstraintWeight: 100000,
 * //   reheatingThreshold: 500,
 * //   reheatingFactor: 150,
 * //   maxReheats: 10,
 * //   tabuSearchEnabled: true,
 * //   ...
 * //   operatorSelectionMode: 'hybrid',
 * // }
 *
 * @example
 * // Valid user input is preserved
 * normalizeOptimizationParameters({
 *   initialTemperature: 250000,
 *   coolingRate: 0.999,
 *   maxIterations: 50000,
 *   tabuSearchEnabled: false,
 * })
 * // {
 * //   initialTemperature: 250000,
 * //   coolingRate: 0.999,
 * //   maxIterations: 50000,
 * //   tabuSearchEnabled: false,
 * //   ...
 * // }
 *
 * @example
 * // Invalid values fall back to defaults
 * normalizeOptimizationParameters({
 *   maxIterations: 500,
 *   reheatingFactor: 1,
 *   intensificationTargetedSelectionRate: 2,
 * })
 * // {
 * //   maxIterations: 20000,
 * //   reheatingFactor: 150,
 * //   intensificationTargetedSelectionRate: 0.7,
 * //   ...
 * // }
 *
 * @example
 * // Targeted operator names are trimmed, filtered, and deduplicated
 * normalizeOptimizationParameters({
 *   intensificationTargetedOperatorNames: [
 *     ' Fix Room Conflict ',
 *     '',
 *     'Fix Room Conflict',
 *     'Fix Lecturer Conflict',
 *   ],
 * })
 * // {
 * //   intensificationTargetedOperatorNames: [
 * //     'Fix Room Conflict',
 * //     'Fix Lecturer Conflict',
 * //   ],
 * //   ...
 * // }
 *
 * @example
 * // Legacy operator-selection modes are translated for the worker
 * normalizeOptimizationParameters({
 *   operatorSelectionMode: 'adaptive' as OptimizationParamsDto['operatorSelectionMode'],
 * })
 * // {
 * //   operatorSelectionMode: 'hybrid',
 * //   ...
 * // }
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
      { min: 1, max: 100 },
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
    logInterval: resolveInteger(
      raw.logInterval,
      DEFAULT_OPTIMIZATION_PARAMETERS.logInterval,
      { min: 1 },
    ),
  };
}
