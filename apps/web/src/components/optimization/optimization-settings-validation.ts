import { z } from 'zod'

import {
  DEFAULT_SA_CONFIG,
  type SAConfig,
} from '@/lib/optimization-types'

export const OPTIMIZATION_SETTINGS_FIELD_LABELS: Record<string, string> = {
  aspirationEnabled: 'Aspiration enabled',
  coolingRate: 'Cooling rate',
  enableIntensification: 'Enable intensification',
  hardConstraintWeight: 'Hard constraint weight',
  initialTemperature: 'Initial temperature',
  intensificationBudgetFractionOfMaxIterations:
    'Budget fraction of max iterations',
  intensificationEarlyStopNoBestImproveIterations:
    'Early stop no-best-improve',
  intensificationIterations: 'Intensification iterations',
  intensificationStagnationLimit: 'Stagnation limit',
  intensificationStartTempCapRatio: 'Start temp cap ratio',
  intensificationStartTempMultiplier: 'Start temp multiplier',
  intensificationStartTemperatureMode: 'Start temperature mode',
  intensificationTargetedOperatorNames: 'Targeted operator names',
  intensificationTargetedSelectionRate: 'Targeted selection rate',
  intensificationUseTabu: 'Use tabu during intensification',
  logInterval: 'Log interval',
  maxIntensificationAttempts: 'Max intensification attempts',
  maxIterations: 'Max iterations',
  maxReheats: 'Max reheats',
  maxTabuListSize: 'Max tabu list size',
  minTemperature: 'Min temperature',
  operatorSelectionMode: 'Operator selection mode',
  reheatingFactor: 'Reheating factor',
  reheatingThreshold: 'Reheating threshold',
  tabuSearchEnabled: 'Enable Tabu Search',
  tabuTenure: 'Tabu tenure',
}

export const OPTIMIZATION_SETTINGS_CLIENT_ERROR_MESSAGE =
  'Periksa kembali field yang masih invalid.'

const OPTIMIZATION_START_TEMPERATURE_MODES = ['phase1-end', 'initial-reset'] as const
const OPERATOR_SELECTION_MODES = ['hybrid', 'roulette-wheel'] as const

function buildNumericFieldSchema({
  field,
  min,
  max,
  integer = false,
}: {
  field: keyof typeof OPTIMIZATION_SETTINGS_FIELD_LABELS
  min?: number
  max?: number
  integer?: boolean
}) {
  const label = OPTIMIZATION_SETTINGS_FIELD_LABELS[field]

  return z.string().trim().superRefine((value, ctx) => {
    if (value.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label} harus diisi`,
      })
      return
    }

    const parsed = Number(value)

    if (!Number.isFinite(parsed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label} harus berupa angka yang valid`,
      })
      return
    }

    if (integer && !Number.isInteger(parsed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label} harus berupa bilangan bulat`,
      })
    }

    if (typeof min === 'number' && parsed < min) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label} tidak boleh kurang dari ${min}`,
      })
    }

    if (typeof max === 'number' && parsed > max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label} tidak boleh lebih dari ${max}`,
      })
    }
  }).transform((value) => Number(value))
}

export const OPTIMIZATION_SETTINGS_NUMERIC_FIELDS = [
  'initialTemperature',
  'minTemperature',
  'coolingRate',
  'maxIterations',
  'hardConstraintWeight',
  'reheatingThreshold',
  'reheatingFactor',
  'maxReheats',
  'tabuTenure',
  'maxTabuListSize',
  'intensificationIterations',
  'maxIntensificationAttempts',
  'intensificationStagnationLimit',
  'intensificationStartTempMultiplier',
  'intensificationStartTempCapRatio',
  'intensificationTargetedSelectionRate',
  'intensificationEarlyStopNoBestImproveIterations',
  'intensificationBudgetFractionOfMaxIterations',
  'logInterval',
] as const

export type OptimizationSettingsNumericField =
  (typeof OPTIMIZATION_SETTINGS_NUMERIC_FIELDS)[number]

const numericFieldSchemas: Record<
  OptimizationSettingsNumericField,
  ReturnType<typeof buildNumericFieldSchema>
> = {
  initialTemperature: buildNumericFieldSchema({
    field: 'initialTemperature',
    min: 1000,
  }),
  minTemperature: buildNumericFieldSchema({
    field: 'minTemperature',
    min: 0.0000001,
  }),
  coolingRate: buildNumericFieldSchema({
    field: 'coolingRate',
    min: 0.9,
    max: 0.9999,
  }),
  maxIterations: buildNumericFieldSchema({
    field: 'maxIterations',
    min: 1000,
    max: 1000000,
    integer: true,
  }),
  hardConstraintWeight: buildNumericFieldSchema({
    field: 'hardConstraintWeight',
    min: 1000,
  }),
  reheatingThreshold: buildNumericFieldSchema({
    field: 'reheatingThreshold',
    min: 100,
    integer: true,
  }),
  reheatingFactor: buildNumericFieldSchema({
    field: 'reheatingFactor',
    min: 1,
  }),
  maxReheats: buildNumericFieldSchema({
    field: 'maxReheats',
    min: 1,
    max: 100,
    integer: true,
  }),
  tabuTenure: buildNumericFieldSchema({
    field: 'tabuTenure',
    min: 10,
    integer: true,
  }),
  maxTabuListSize: buildNumericFieldSchema({
    field: 'maxTabuListSize',
    min: 100,
    integer: true,
  }),
  intensificationIterations: buildNumericFieldSchema({
    field: 'intensificationIterations',
    min: 500,
    integer: true,
  }),
  maxIntensificationAttempts: buildNumericFieldSchema({
    field: 'maxIntensificationAttempts',
    min: 1,
    integer: true,
  }),
  intensificationStagnationLimit: buildNumericFieldSchema({
    field: 'intensificationStagnationLimit',
    min: 1,
    integer: true,
  }),
  intensificationStartTempMultiplier: buildNumericFieldSchema({
    field: 'intensificationStartTempMultiplier',
    min: 0.000001,
  }),
  intensificationStartTempCapRatio: buildNumericFieldSchema({
    field: 'intensificationStartTempCapRatio',
    min: 0.000001,
  }),
  intensificationTargetedSelectionRate: buildNumericFieldSchema({
    field: 'intensificationTargetedSelectionRate',
    min: 0,
    max: 1,
  }),
  intensificationEarlyStopNoBestImproveIterations: buildNumericFieldSchema({
    field: 'intensificationEarlyStopNoBestImproveIterations',
    min: 1,
    integer: true,
  }),
  intensificationBudgetFractionOfMaxIterations: buildNumericFieldSchema({
    field: 'intensificationBudgetFractionOfMaxIterations',
    min: 0.000001,
    max: 1,
  }),
  logInterval: buildNumericFieldSchema({
    field: 'logInterval',
    min: 1,
    integer: true,
  }),
}

export interface OptimizationSettingsDraft {
  initialTemperature: string
  minTemperature: string
  coolingRate: string
  maxIterations: string
  hardConstraintWeight: string
  reheatingThreshold: string
  reheatingFactor: string
  maxReheats: string
  tabuSearchEnabled: boolean
  tabuTenure: string
  maxTabuListSize: string
  aspirationEnabled: boolean
  enableIntensification: boolean
  intensificationIterations: string
  maxIntensificationAttempts: string
  intensificationStagnationLimit: string
  intensificationStartTemperatureMode: SAConfig['intensificationStartTemperatureMode']
  intensificationStartTempMultiplier: string
  intensificationStartTempCapRatio: string
  intensificationUseTabu: boolean
  intensificationTargetedOperatorNames: string
  intensificationTargetedSelectionRate: string
  intensificationEarlyStopNoBestImproveIterations: string
  intensificationBudgetFractionOfMaxIterations: string
  operatorSelectionMode: SAConfig['operatorSelectionMode']
  logInterval: string
}

export type OptimizationSettingsField = keyof OptimizationSettingsDraft
export type OptimizationSettingsFieldErrors = Partial<
  Record<OptimizationSettingsField, string>
>
export type OptimizationSettingsTouchedFields = Partial<
  Record<OptimizationSettingsField, boolean>
>

const optimizationSettingsDraftSchema = z
  .object({
    ...numericFieldSchemas,
    tabuSearchEnabled: z.boolean(),
    aspirationEnabled: z.boolean(),
    enableIntensification: z.boolean(),
    intensificationStartTemperatureMode: z.enum(
      OPTIMIZATION_START_TEMPERATURE_MODES,
    ),
    intensificationUseTabu: z.boolean(),
    intensificationTargetedOperatorNames: z.string(),
    operatorSelectionMode: z.enum(OPERATOR_SELECTION_MODES),
  })
  .transform((value): SAConfig => ({
    initialTemperature: value.initialTemperature,
    minTemperature: value.minTemperature,
    coolingRate: value.coolingRate,
    maxIterations: value.maxIterations,
    hardConstraintWeight: value.hardConstraintWeight,
    reheatingThreshold: value.reheatingThreshold,
    reheatingFactor: value.reheatingFactor,
    maxReheats: value.maxReheats,
    tabuSearchEnabled: value.tabuSearchEnabled,
    tabuTenure: value.tabuTenure,
    maxTabuListSize: value.maxTabuListSize,
    aspirationEnabled: value.aspirationEnabled,
    enableIntensification: value.enableIntensification,
    intensificationIterations: value.intensificationIterations,
    maxIntensificationAttempts: value.maxIntensificationAttempts,
    intensificationStagnationLimit: value.intensificationStagnationLimit,
    intensificationStartTemperatureMode:
      value.intensificationStartTemperatureMode,
    intensificationStartTempMultiplier:
      value.intensificationStartTempMultiplier,
    intensificationStartTempCapRatio: value.intensificationStartTempCapRatio,
    intensificationUseTabu: value.intensificationUseTabu,
    intensificationTargetedOperatorNames: parseOperatorNames(
      value.intensificationTargetedOperatorNames,
    ),
    intensificationTargetedSelectionRate:
      value.intensificationTargetedSelectionRate,
    intensificationEarlyStopNoBestImproveIterations:
      value.intensificationEarlyStopNoBestImproveIterations,
    intensificationBudgetFractionOfMaxIterations:
      value.intensificationBudgetFractionOfMaxIterations,
    operatorSelectionMode: value.operatorSelectionMode,
    logging: {
      ...DEFAULT_SA_CONFIG.logging,
      logInterval: value.logInterval,
    },
  }))

function parseOperatorNames(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

function mapZodIssuesToFieldErrors(
  issues: z.ZodIssue[],
): OptimizationSettingsFieldErrors {
  return issues.reduce<OptimizationSettingsFieldErrors>((errors, issue) => {
    const [field] = issue.path

    if (typeof field === 'string' && !(field in errors)) {
      errors[field as OptimizationSettingsField] = issue.message
    }

    return errors
  }, {})
}

export function buildOptimizationSettingsDraft(
  config: SAConfig,
): OptimizationSettingsDraft {
  return {
    initialTemperature: String(config.initialTemperature),
    minTemperature: String(config.minTemperature),
    coolingRate: String(config.coolingRate),
    maxIterations: String(config.maxIterations),
    hardConstraintWeight: String(config.hardConstraintWeight),
    reheatingThreshold: String(config.reheatingThreshold),
    reheatingFactor: String(config.reheatingFactor),
    maxReheats: String(config.maxReheats),
    tabuSearchEnabled: config.tabuSearchEnabled,
    tabuTenure: String(config.tabuTenure),
    maxTabuListSize: String(config.maxTabuListSize),
    aspirationEnabled: config.aspirationEnabled,
    enableIntensification: config.enableIntensification,
    intensificationIterations: String(config.intensificationIterations),
    maxIntensificationAttempts: String(config.maxIntensificationAttempts),
    intensificationStagnationLimit: String(
      config.intensificationStagnationLimit,
    ),
    intensificationStartTemperatureMode:
      config.intensificationStartTemperatureMode,
    intensificationStartTempMultiplier: String(
      config.intensificationStartTempMultiplier,
    ),
    intensificationStartTempCapRatio: String(
      config.intensificationStartTempCapRatio,
    ),
    intensificationUseTabu: config.intensificationUseTabu,
    intensificationTargetedOperatorNames:
      config.intensificationTargetedOperatorNames.join(', '),
    intensificationTargetedSelectionRate: String(
      config.intensificationTargetedSelectionRate,
    ),
    intensificationEarlyStopNoBestImproveIterations: String(
      config.intensificationEarlyStopNoBestImproveIterations,
    ),
    intensificationBudgetFractionOfMaxIterations: String(
      config.intensificationBudgetFractionOfMaxIterations,
    ),
    operatorSelectionMode: config.operatorSelectionMode,
    logInterval: String(config.logging.logInterval),
  }
}

export function parseOptimizationSettingsNumberField(
  field: OptimizationSettingsNumericField,
  value: string,
) {
  return numericFieldSchemas[field].safeParse(value)
}

export function validateOptimizationSettingsField(
  values: OptimizationSettingsDraft,
  field: OptimizationSettingsField,
) {
  const parsed = optimizationSettingsDraftSchema.safeParse(values)

  if (parsed.success) {
    return { error: undefined }
  }

  const fieldErrors = mapZodIssuesToFieldErrors(parsed.error.issues)

  return {
    error: fieldErrors[field],
  }
}

export function validateOptimizationSettingsDraft(
  values: OptimizationSettingsDraft,
) {
  const parsed = optimizationSettingsDraftSchema.safeParse(values)

  if (parsed.success) {
    return {
      success: true as const,
      data: parsed.data,
      fieldErrors: {},
    }
  }

  return {
    success: false as const,
    fieldErrors: mapZodIssuesToFieldErrors(parsed.error.issues),
  }
}
