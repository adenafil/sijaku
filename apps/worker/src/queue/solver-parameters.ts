const DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES: string[] = [
  'Fix Lecturer Conflict',
  'Fix Room Conflict',
  'Fix Room Capacity',
  'Fix Prodi Conflict',
];

export const DEFAULT_SOLVER_PARAMETERS = {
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
  intensificationStartTemperatureMode: 'phase1-end' as const,
  intensificationStartTempMultiplier: 1.0,
  intensificationStartTempCapRatio: 1.0,
  intensificationUseTabu: true,
  intensificationTargetedOperatorNames: [
    ...DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  ],
  intensificationTargetedSelectionRate: 0.7,
  intensificationEarlyStopNoBestImproveIterations: 800,
  intensificationBudgetFractionOfMaxIterations: 0.25,
  operatorSelectionMode: 'hybrid' as const,
  logInterval: 10_000,
};

export type SolverOperatorSelectionMode = 'hybrid' | 'roulette-wheel';

export interface SolverParameterInput {
  initialTemperature?: unknown;
  minTemperature?: unknown;
  coolingRate?: unknown;
  maxIterations?: unknown;
  hardConstraintWeight?: unknown;
  reheatingThreshold?: unknown;
  reheatingFactor?: unknown;
  maxReheats?: unknown;
  tabuSearchEnabled?: unknown;
  tabuTenure?: unknown;
  maxTabuListSize?: unknown;
  aspirationEnabled?: unknown;
  enableIntensification?: unknown;
  intensificationIterations?: unknown;
  maxIntensificationAttempts?: unknown;
  intensificationStagnationLimit?: unknown;
  intensificationStartTemperatureMode?: unknown;
  intensificationStartTempMultiplier?: unknown;
  intensificationStartTempCapRatio?: unknown;
  intensificationUseTabu?: unknown;
  intensificationTargetedOperatorNames?: unknown;
  intensificationTargetedSelectionRate?: unknown;
  intensificationEarlyStopNoBestImproveIterations?: unknown;
  intensificationBudgetFractionOfMaxIterations?: unknown;
  operatorSelectionMode?: unknown;
  logInterval?: unknown;
}

export interface ResolvedSolverParameters {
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
  operatorSelectionMode: SolverOperatorSelectionMode;
  logInterval: number;
}

export function resolveNumber(
  value: unknown,
  fallback: number,
  options: { min?: number; max?: number; strictGreaterThanMin?: boolean } = {},
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }

  if (options.min !== undefined) {
    if (options.strictGreaterThanMin ? value <= options.min : value < options.min) {
      return fallback;
    }
  }

  if (options.max !== undefined && value > options.max) {
    return fallback;
  }

  return value;
}

export function resolveInteger(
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

export function resolveBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function sanitizeTargetedOperatorNames(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const sanitized = value
    .map((name) => (typeof name === 'string' ? name.trim() : ''))
    .filter((name) => name.length > 0);

  return Array.from(new Set(sanitized));
}

export function resolveOperatorSelectionMode(value: unknown): SolverOperatorSelectionMode {
  if (value === 'adaptive') {
    return 'hybrid';
  }

  if (value === 'random') {
    return 'roulette-wheel';
  }

  if (value === 'hybrid' || value === 'roulette-wheel') {
    return value;
  }

  return DEFAULT_SOLVER_PARAMETERS.operatorSelectionMode;
}

/**
 * Normalizes untrusted BullMQ job payload parameters into a complete solver
 * configuration, falling back to conservative defaults for invalid values.
 */
export function resolveSolverParameters(parameters: unknown): ResolvedSolverParameters {
  const raw = (parameters ?? {}) as SolverParameterInput;
  const targetedOperatorNames = sanitizeTargetedOperatorNames(
    raw.intensificationTargetedOperatorNames,
  );

  return {
    initialTemperature: resolveNumber(
      raw.initialTemperature,
      DEFAULT_SOLVER_PARAMETERS.initialTemperature,
      { strictGreaterThanMin: true, min: 0 },
    ),
    minTemperature: resolveNumber(
      raw.minTemperature,
      DEFAULT_SOLVER_PARAMETERS.minTemperature,
      { strictGreaterThanMin: true, min: 0 },
    ),
    coolingRate: resolveNumber(
      raw.coolingRate,
      DEFAULT_SOLVER_PARAMETERS.coolingRate,
      { strictGreaterThanMin: true, min: 0, max: 0.999999 },
    ),
    maxIterations: resolveInteger(
      raw.maxIterations,
      DEFAULT_SOLVER_PARAMETERS.maxIterations,
      { min: 1 },
    ),
    hardConstraintWeight: resolveNumber(
      raw.hardConstraintWeight,
      DEFAULT_SOLVER_PARAMETERS.hardConstraintWeight,
      { strictGreaterThanMin: true, min: 0 },
    ),
    reheatingThreshold: resolveInteger(
      raw.reheatingThreshold,
      DEFAULT_SOLVER_PARAMETERS.reheatingThreshold,
      { min: 1 },
    ),
    reheatingFactor: resolveNumber(
      raw.reheatingFactor,
      DEFAULT_SOLVER_PARAMETERS.reheatingFactor,
      { strictGreaterThanMin: true, min: 1 },
    ),
    maxReheats: resolveInteger(
      raw.maxReheats,
      DEFAULT_SOLVER_PARAMETERS.maxReheats,
      { min: 0 },
    ),
    tabuSearchEnabled: resolveBoolean(
      raw.tabuSearchEnabled,
      DEFAULT_SOLVER_PARAMETERS.tabuSearchEnabled,
    ),
    tabuTenure: resolveInteger(
      raw.tabuTenure,
      DEFAULT_SOLVER_PARAMETERS.tabuTenure,
      { min: 1 },
    ),
    maxTabuListSize: resolveInteger(
      raw.maxTabuListSize,
      DEFAULT_SOLVER_PARAMETERS.maxTabuListSize,
      { min: 1 },
    ),
    aspirationEnabled: resolveBoolean(
      raw.aspirationEnabled,
      DEFAULT_SOLVER_PARAMETERS.aspirationEnabled,
    ),
    enableIntensification: resolveBoolean(
      raw.enableIntensification,
      DEFAULT_SOLVER_PARAMETERS.enableIntensification,
    ),
    intensificationIterations: resolveInteger(
      raw.intensificationIterations,
      DEFAULT_SOLVER_PARAMETERS.intensificationIterations,
      { min: 1 },
    ),
    maxIntensificationAttempts: resolveInteger(
      raw.maxIntensificationAttempts,
      DEFAULT_SOLVER_PARAMETERS.maxIntensificationAttempts,
      { min: 1 },
    ),
    intensificationStagnationLimit: resolveInteger(
      raw.intensificationStagnationLimit,
      DEFAULT_SOLVER_PARAMETERS.intensificationStagnationLimit,
      { min: 1 },
    ),
    intensificationStartTemperatureMode:
      raw.intensificationStartTemperatureMode === 'initial-reset'
        ? 'initial-reset'
        : DEFAULT_SOLVER_PARAMETERS.intensificationStartTemperatureMode,
    intensificationStartTempMultiplier: resolveNumber(
      raw.intensificationStartTempMultiplier,
      DEFAULT_SOLVER_PARAMETERS.intensificationStartTempMultiplier,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationStartTempCapRatio: resolveNumber(
      raw.intensificationStartTempCapRatio,
      DEFAULT_SOLVER_PARAMETERS.intensificationStartTempCapRatio,
      { strictGreaterThanMin: true, min: 0 },
    ),
    intensificationUseTabu: resolveBoolean(
      raw.intensificationUseTabu,
      DEFAULT_SOLVER_PARAMETERS.intensificationUseTabu,
    ),
    intensificationTargetedOperatorNames:
      targetedOperatorNames.length > 0
        ? targetedOperatorNames
        : [...DEFAULT_SOLVER_PARAMETERS.intensificationTargetedOperatorNames],
    intensificationTargetedSelectionRate: resolveNumber(
      raw.intensificationTargetedSelectionRate,
      DEFAULT_SOLVER_PARAMETERS.intensificationTargetedSelectionRate,
      { min: 0, max: 1 },
    ),
    intensificationEarlyStopNoBestImproveIterations: resolveInteger(
      raw.intensificationEarlyStopNoBestImproveIterations,
      DEFAULT_SOLVER_PARAMETERS.intensificationEarlyStopNoBestImproveIterations,
      { min: 1 },
    ),
    intensificationBudgetFractionOfMaxIterations: resolveNumber(
      raw.intensificationBudgetFractionOfMaxIterations,
      DEFAULT_SOLVER_PARAMETERS.intensificationBudgetFractionOfMaxIterations,
      { strictGreaterThanMin: true, min: 0, max: 1 },
    ),
    operatorSelectionMode: resolveOperatorSelectionMode(raw.operatorSelectionMode),
    logInterval: resolveInteger(raw.logInterval, DEFAULT_SOLVER_PARAMETERS.logInterval, {
      min: 1,
    }),
  };
}
