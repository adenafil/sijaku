export enum OptimizationStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum AlgorithmType {
  SIMULATED_ANNEALING = 'SIMULATED_ANNEALING',
  GENETIC_ALGORITHM = 'GENETIC_ALGORITHM',
  TABU_SEARCH = 'TABU_SEARCH',
}

export interface OptimizationParams {
  initialTemperature?: number;
  minTemperature?: number;
  coolingRate?: number;
  maxIterations?: number;
  hardConstraintWeight?: number;
  reheatingThreshold?: number;
  reheatingFactor?: number;
  maxReheats?: number;
  tabuSearchEnabled?: boolean;
  tabuTenure?: number;
  maxTabuListSize?: number;
  aspirationEnabled?: boolean;
  enableIntensification?: boolean;
  intensificationIterations?: number;
}

export interface OptimizationResult {
  id: string;
  algorithm: AlgorithmType;
  status: OptimizationStatus;
  params: OptimizationParams;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  finalCost?: number;
  bestCost?: number;
  totalIterations?: number;
  schedulesCreated?: number;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OptimizationProgress {
  optimizationId: string;
  iteration: number;
  currentCost: number;
  bestCost: number;
  temperature: number;
  hardViolations: number;
  softViolations: number;
  progress: number;
}

export interface QueueStatus {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface RunOptimizationDto {
  algorithm?: AlgorithmType;
  params?: OptimizationParams;
}
