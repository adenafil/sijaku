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

export interface OptimizationMetrics {
  finalCost?: number;
  initialCost?: number;
  improvement?: number;
  hardViolations?: number;
  softViolations?: number;
  totalIterations?: number;
  totalReheats?: number;
  tabuHits?: number;
  acceptedMoves?: number;
  rejectedMoves?: number;
  duration?: string;
  convergenceIteration?: number;
}

export interface OptimizationHistoryItem {
  iteration: number;
  currentCost: number;
  bestCost: number;
  temperature: number;
  hardViolations: number;
  softViolations: number;
  tabuListSize?: number;
  // v2.4.0: Additional real-time metrics
  tabuHits?: number;
  tabuSize?: number;
  acceptedMoves?: number;
  rejectedMoves?: number;
  totalReheats?: number;
  stagnationCount?: number;
  phase?: string;
  improvement?: number;
}

export interface OperatorStat {
  operatorName: string;
  attempts: number;
  improvements: number;
  accepted: number;
  successRate: number;
}

export interface ViolationItem {
  constraintName: string;
  description: string;
  penalty: number;
}

export interface ViolationsData {
  hard: ViolationItem[];
  soft: ViolationItem[];
}

export interface OptimizationResult {
  id: string;
  name?: string;
  algorithm: AlgorithmType;
  algorithmType?: string;
  status: OptimizationStatus;
  parameters?: OptimizationParams;
  config?: OptimizationParams;
  metrics?: OptimizationMetrics;
  history?: OptimizationHistoryItem[];
  startTime?: Date;
  endTime?: Date;
  duration?: number | string;  // v2.4.0: Formatted duration (e.g., "HH:MM:SS")
  finalCost?: number;
  bestCost?: number;
  totalIterations?: number;
  schedulesCreated?: number;
  errorMessage?: string;
  operatorStats?: OperatorStat[];
  violations?: ViolationsData;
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
  // v2.4.0: tabuHits counts rejections, tabuSize is the list size
  tabuHits?: number;
  tabuSize?: number;
  // v2.4.0: Added initialCost and improvement
  initialCost?: number;
  improvement?: number;
  acceptedMoves?: number;
  rejectedMoves?: number;
  totalReheats?: number;
  convergenceIteration?: number;
  stagnationCount?: number;
  phase?: string;
  timestamp?: number;
}

export interface QueueStatus {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
}

export interface RunOptimizationDto {
  name: string;
  algorithmType: 'SA' | 'TS' | 'HYBRID';
  parameters?: OptimizationParams;
  clearExisting?: boolean;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedOptimizationResponse {
  data: OptimizationResult[];
  meta: PaginationMeta;
}

export interface OptimizationFilters {
  page?: number;
  pageSize?: number;
  algorithmType?: AlgorithmType;
  status?: OptimizationStatus;
  appliedToSchedule?: boolean;
}
