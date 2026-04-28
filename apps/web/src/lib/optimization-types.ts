export interface SAConfig {
  // Core SA Parameters
  initialTemperature: number
  minTemperature: number
  coolingRate: number
  maxIterations: number
  hardConstraintWeight: number

  // Reheating Configuration
  reheatingThreshold: number
  reheatingFactor: number
  maxReheats: number

  // Tabu Search Configuration
  tabuSearchEnabled: boolean
  tabuTenure: number
  maxTabuListSize: number
  aspirationEnabled: boolean

  // Intensification Configuration
  enableIntensification: boolean
  intensificationIterations: number
  maxIntensificationAttempts: number
  intensificationStagnationLimit: number
  intensificationStartTemperatureMode: 'phase1-end' | 'initial-reset'
  intensificationStartTempMultiplier: number
  intensificationStartTempCapRatio: number
  intensificationUseTabu: boolean
  intensificationTargetedOperatorNames: string[]
  intensificationTargetedSelectionRate: number
  intensificationEarlyStopNoBestImproveIterations: number
  intensificationBudgetFractionOfMaxIterations: number
  operatorSelectionMode: 'hybrid' | 'roulette-wheel'

  // Logging
  logging: {
    enabled: boolean
    level: 'debug' | 'info' | 'warn' | 'error'
    logInterval: number
  }
}

export type OptimizationApiParams = Omit<SAConfig, 'logging'>

export const DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES = [
  'Fix Friday Prayer Conflict',
  'Swap Friday with Non-Friday',
  'Fix Lecturer Conflict',
  'Fix Room Conflict',
  'Fix Max Daily Periods',
  'Fix Room Capacity',
] as const

export function buildOptimizationParamsPayload(config: SAConfig): OptimizationApiParams {
  const { logging: _logging, ...params } = config
  const targetedOperatorNames = Array.from(
    new Set(
      params.intensificationTargetedOperatorNames
        .map((name) => name.trim())
        .filter((name) => name.length > 0)
    )
  )

  return {
    ...params,
    intensificationTargetedOperatorNames:
      targetedOperatorNames.length > 0
        ? targetedOperatorNames
        : [...DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES],
  }
}

export interface OptimizationResult {
  id: string
  name: string
  createdAt: string
  status: 'completed' | 'running' | 'failed' | 'stopped' | 'pending'
  config: Partial<SAConfig>
  finalCost?: number
  bestCost?: number
  hardViolations?: number
  softViolations?: number
  duration?: string
  // Metrics are now calculated from history data (API no longer returns metrics field)
  metrics?: {
    finalCost: number
    initialCost: number
    improvement: number
    hardViolations: number
    softViolations: number
    totalIterations: number
    totalReheats: number
    tabuHits: number
    tabuSize?: number  // v2.4.0: Current tabu list size
    acceptedMoves: number
    rejectedMoves: number
    duration: string
    convergenceIteration: number
  }
  history: OptimizationHistoryPoint[]
}

export interface OptimizationHistoryPoint {
  iteration: number
  temperature: number
  currentCost: number
  bestCost: number
  hardViolations: number
  softViolations: number
  tabuListSize: number
  tabuHits?: number  // v2.4.0: tabuHits now counts rejections
  // v2.4.0: Additional real-time metrics
  acceptedMoves?: number
  rejectedMoves?: number
  totalReheats?: number
  stagnationCount?: number
  phase?: string
  improvement?: number
}

export const DEFAULT_SA_CONFIG: SAConfig = {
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
  intensificationTargetedOperatorNames: [...DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES],
  intensificationTargetedSelectionRate: 0.7,
  intensificationEarlyStopNoBestImproveIterations: 800,
  intensificationBudgetFractionOfMaxIterations: 0.25,
  operatorSelectionMode: 'hybrid',
  logging: {
    enabled: true,
    level: 'info',
    logInterval: 500,
  },
}
