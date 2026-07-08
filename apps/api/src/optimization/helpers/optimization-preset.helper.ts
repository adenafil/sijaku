export enum OptimizationPreset {
  FAST = 'FAST',
  MEDIUM = 'MEDIUM',
  SLOW = 'SLOW',
}

export interface PresetOptimizationParameters {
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
  logInterval: number;
}

const SHARED_PRESET_PARAMETERS = {
  initialTemperature: 100000,
  minTemperature: 0.0000001,
  coolingRate: 0.9995,
  hardConstraintWeight: 100000,
  tabuSearchEnabled: false,
  tabuTenure: 50,
  maxTabuListSize: 1000,
  aspirationEnabled: true,
  enableIntensification: false,
} as const;

const PRESET_PARAMETER_MATRIX: Record<
  OptimizationPreset,
  PresetOptimizationParameters
> = {
  [OptimizationPreset.FAST]: {
    ...SHARED_PRESET_PARAMETERS,
    maxIterations: 20_000,
    reheatingThreshold: 500,
    reheatingFactor: 150,
    maxReheats: 10,
    logInterval: 500,
    tabuSearchEnabled: true,
    tabuTenure: 50,
    maxTabuListSize: 1_000,
  },
  [OptimizationPreset.MEDIUM]: {
    ...SHARED_PRESET_PARAMETERS,
    maxIterations: 60_000,
    reheatingThreshold: 50_000_000,
    reheatingFactor: 2,
    maxReheats: 20,
    tabuSearchEnabled: true,
    tabuTenure: 5_000,
    maxTabuListSize: 10_000,
    logInterval: 1_000,
  },
  [OptimizationPreset.SLOW]: {
    ...SHARED_PRESET_PARAMETERS,
    maxIterations: 100_000,
    reheatingThreshold: 500,
    reheatingFactor: 2,
    maxReheats: 20,
    tabuSearchEnabled: true,
    tabuTenure: 5_000,
    maxTabuListSize: 10_000,
    logInterval: 2_000,
  },
};

export function isOptimizationPreset(value: unknown): value is OptimizationPreset {
  return Object.values(OptimizationPreset).includes(value as OptimizationPreset);
}

export function resolveOptimizationPreset(
  value: unknown,
  fallback: OptimizationPreset = OptimizationPreset.FAST,
): OptimizationPreset {
  return isOptimizationPreset(value) ? value : fallback;
}

export function getOptimizationPresetParameters(
  preset: OptimizationPreset,
): PresetOptimizationParameters {
  return PRESET_PARAMETER_MATRIX[preset];
}

export function applyOptimizationAdvancedOverrides(
  preset: OptimizationPreset,
  overrides?: OptimizationParamsDto,
): OptimizationParamsDto {
  return {
    ...getOptimizationPresetParameters(preset),
    ...(overrides ?? {}),
  };
}
import { OptimizationParamsDto } from '../dto/optimization.dto';
