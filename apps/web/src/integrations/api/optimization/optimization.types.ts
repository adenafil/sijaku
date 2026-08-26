export enum OptimizationStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum AlgorithmType {
  SA = 'SA',
  TS = 'TS',
  HYBRID = 'HYBRID',
}

export type OptimizationPreset = 'FAST' | 'MEDIUM' | 'SLOW';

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
  maxIntensificationAttempts?: number;
  intensificationStagnationLimit?: number;
  intensificationStartTemperatureMode?: 'phase1-end' | 'initial-reset';
  intensificationStartTempMultiplier?: number;
  intensificationStartTempCapRatio?: number;
  intensificationUseTabu?: boolean;
  intensificationTargetedOperatorNames?: string[];
  intensificationTargetedSelectionRate?: number;
  intensificationEarlyStopNoBestImproveIterations?: number;
  intensificationBudgetFractionOfMaxIterations?: number;
  operatorSelectionMode?: 'hybrid' | 'roulette-wheel';
  logInterval?: number;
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
  convergenceIteration?: number;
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

export type InitialPlacementFailureReason =
  | 'no_lecturer'
  | 'no_compatible_room'
  | 'no_conflict_free_room_for_any_valid_slot'
  | 'no_valid_timeslot_due_to_audience_conflict'
  | 'no_valid_timeslot_due_to_lecturer_conflict'
  | 'mixed_constraints'
  | 'greedy_order_miss';

export interface InitialPlacementDiagnostics {
  failureReason: Exclude<InitialPlacementFailureReason, 'no_lecturer'>;
  classGroupLabel: string;
  classType: string;
  lecturerCodes: string[];
  compatibleRoomsIgnoringCapacityCount: number;
  sufficientCapacityRoomsCount: number;
  strictCompatibleRoomCount: number;
  structurallyValidSlotCount: number;
  validSlotsIgnoringAudienceCount: number;
  validSlotsIgnoringLecturerCount: number;
  validSlotsBeforeRoomAssignmentCount: number;
  strictValidSlotRoomCombinationCount: number;
  fallbackValidSlotRoomCombinationCount: number;
}

export interface InitialUnplacedClass {
  courseCode: string;
  courseName: string;
  className: string;
  prodi: string[];
  participants: number;
  lecturerCodes: string[];
  reason: InitialPlacementFailureReason;
  diagnostics: InitialPlacementDiagnostics | null;
}

export interface OptimizationFailureDetails {
  stage: 'INITIAL_SOLUTION';
  totalClasses: number;
  placedCount: number;
  strictPlacementCount: number;
  fallbackPlacementCount: number;
  forcePlacementCount: number;
  unplacedClasses: InitialUnplacedClass[];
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
  duration?: number | string; // v2.4.0: Formatted duration (e.g., "HH:MM:SS")
  finalCost?: number;
  bestCost?: number;
  totalIterations?: number;
  schedulesCreated?: number;
  errorMessage?: string;
  failureCode?: string | null;
  failureDetails?: OptimizationFailureDetails | null;
  unplacedCount?: number;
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

export interface OptimizationProgressView extends OptimizationProgress {
  status?: OptimizationStatus | 'IDLE';
  totalIterations?: number;
  configuredMaxIterations?: number | null;
  completedEarly?: boolean | null;
  duration?: number | string;
}

export interface OptimizationCompletionEvent {
  optimizationId: string;
  finalCost?: number;
  duration?: number;
  totalIterations?: number | null;
  configuredMaxIterations?: number | null;
  completedEarly?: boolean | null;
  timestamp: number;
}

export interface OptimizationErrorEvent {
  optimizationId: string;
  error: string;
  message?: string;
  name?: string;
  failureCode?: string | null;
  unplacedCount?: number;
  timestamp: number;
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
  algorithmType?: AlgorithmType;
  preset?: OptimizationPreset;
  parameters?: OptimizationParams;
}

export interface OptimizationStartedResponse {
  id?: string;
  optimization?: {
    id?: string;
  };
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
}

export type TimetableShareBasis = 'class' | 'lecturer' | 'summary';
export type TimetableShareVariant = 'color' | 'plain';

export interface TimetableShare {
  id: string;
  basis: TimetableShareBasis;
  variant: TimetableShareVariant;
  filename: string;
  createdAt: string;
  snapshotUpdatedAt: string;
  revokedAt: string | null;
  accessCount: number;
  lastAccessedAt: string | null;
  path?: string;
  linkAvailable: boolean;
}

export interface CreatedTimetableShare extends TimetableShare {
  path: string;
  linkAvailable: true;
}
