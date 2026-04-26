import {
  OptimizationFiltersDto,
  RunOptimizationDto,
} from '../dto/optimization.dto';

export interface AuthenticatedSocketUser {
  id: string;
  email?: string;
  name?: string;
}

export interface OptimizationGatewayErrorPayload {
  error: true;
  message: string;
}

export type OptimizationListPayload = OptimizationFiltersDto;
export interface OptimizationDetailPayload {
  id: string;
}
export type RunOptimizationPayload = RunOptimizationDto;
export interface CancelOptimizationPayload {
  id: string;
}
export interface DeleteOptimizationPayload {
  id: string;
}

export interface OptimizationProgressEventPayload {
  status?: string;
  cancelled?: boolean;
  iteration?: number;
  currentCost?: number;
  bestCost?: number;
  temperature?: number;
  hardViolations?: number;
  softViolations?: number;
  tabuHits?: number;
  tabuSize?: number;
  progress?: number;
  initialCost?: number;
  improvement?: number;
  acceptedMoves?: number;
  rejectedMoves?: number;
  totalReheats?: number;
  convergenceIteration?: number;
  stagnationCount?: number;
  phase?: string;
}

export interface OptimizationCompletionEventPayload {
  cancelled?: boolean;
  fitness?: number;
  iterations?: number;
  maxIterations?: number;
  executionTime?: number;
}
