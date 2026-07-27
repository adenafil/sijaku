import { OptimizationStatus } from '@sijaku/database';

export type TimetablePdfVariant = 'color' | 'plain';
export type TimetablePdfBasis = 'class' | 'lecturer' | 'summary';

export interface RedisOptimizationProgress {
  iteration?: number;
  cost?: number;
  bestCost?: number;
  temperature?: number;
  hardViolations?: number;
  softViolations?: number;
  tabuHits?: number;
  tabuSize?: number;
  timestamp?: number;
  initialCost?: number;
  improvement?: number;
  acceptedMoves?: number;
  rejectedMoves?: number;
  totalReheats?: number;
  convergenceIteration?: number;
  stagnationCount?: number;
  phase?: string;
}

export interface OptimizationProgressResultSnapshot {
  status: OptimizationStatus;
  parameters: unknown;
  initialCost?: unknown;
  hardViolations?: number | null;
  softViolations?: number | null;
  executionTime?: number | null;
  createdAt: Date;
  acceptedMoves?: number | null;
  rejectedMoves?: number | null;
  totalReheats?: number | null;
}

export interface OptimizationProgressIterationSnapshot {
  iteration: number;
  cost: unknown;
  bestCost?: unknown;
  temperature?: unknown;
  hardViolations?: number | null;
  softViolations?: number | null;
  tabuHits?: number | null;
  tabuSize?: number | null;
  tabuListSize?: number | null;
  createdAt: Date;
}

export interface OptimizationProgressCalculationInput {
  result: OptimizationProgressResultSnapshot;
  latestIteration?: OptimizationProgressIterationSnapshot | null;
  redisProgress?: RedisOptimizationProgress | null;
  jobState: string;
}
