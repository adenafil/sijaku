import type { Dispatch, SetStateAction } from 'react';
import type { OptimizationStatus } from '@/integrations/api/optimization/optimization.types';
import type { SAConfig } from '@/lib/optimization-types';

export interface OptimizationListItem {
  id: string;
  name: string;
  createdAt: string | Date;
  status: OptimizationStatus;
  progress?: number;
  currentCost?: number;
  finalCost?: number;
  bestCost?: number;
  iteration?: number;
  maxIterations?: number;
  hardViolations?: number;
  softViolations?: number;
  failureCode?: string | null;
  unplacedCount?: number;
}

export interface OptimizationExpandedSections {
  core: boolean;
  reheating: boolean;
  tabu: boolean;
  intensification: boolean;
}

export type UpdateOptimizationConfig = <K extends keyof SAConfig>(
  key: K,
  value: SAConfig[K],
) => void;

export type SetBooleanState = Dispatch<SetStateAction<boolean>>;
