import {
  AlgorithmType,
  OptimizationPlacementIssueSeverity,
  OptimizationPlacementIssueType,
  OptimizationStatus,
} from '@sijaku/database';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsBoolean,
  Min,
  Max,
  IsInt,
  ValidateNested,
  IsArray,
  ArrayUnique,
  IsIn,
} from 'class-validator';
import { OptimizationPreset } from '../helpers/optimization-preset.helper';

const CANONICAL_OPERATOR_SELECTION_MODES = ['hybrid', 'roulette-wheel'] as const;
const LEGACY_OPERATOR_SELECTION_MODES = ['adaptive', 'random'] as const;

export class OptimizationParamsDto {
  @ApiPropertyOptional({
    description: 'Initial temperature for Simulated Annealing',
    example: 100000,
    minimum: 1000,
  })
  @IsOptional()
  @IsNumber()
  @Min(1000)
  initialTemperature?: number;

  @ApiPropertyOptional({
    description: 'Minimum temperature',
    example: 0.0000001,
    minimum: 0.0000001,
  })
  @IsOptional()
  @IsNumber()
  minTemperature?: number;

  @ApiPropertyOptional({
    description: 'Cooling rate',
    example: 0.9995,
    minimum: 0.9,
    maximum: 0.9999,
  })
  @IsOptional()
  @IsNumber()
  @Min(0.9)
  @Max(0.9999)
  coolingRate?: number;

  @ApiPropertyOptional({
    description: 'Maximum iterations',
    example: 20000,
    minimum: 1000,
    maximum: 1000000,
  })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(1000000)
  maxIterations?: number;

  @ApiPropertyOptional({
    description: 'Hard constraint weight penalty',
    example: 100000,
    minimum: 1000,
  })
  @IsOptional()
  @IsNumber()
  @Min(1000)
  hardConstraintWeight?: number;

  @ApiPropertyOptional({
    description: 'Reheating threshold (iterations without improvement)',
    example: 500,
    minimum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(100)
  reheatingThreshold?: number;

  @ApiPropertyOptional({
    description: 'Reheating factor',
    example: 150,
    minimum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  reheatingFactor?: number;

  @ApiPropertyOptional({
    description: 'Maximum number of reheats',
    example: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxReheats?: number;

  @ApiPropertyOptional({
    description: 'Enable Tabu Search',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  tabuSearchEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Tabu tenure (how long a state stays tabu)',
    example: 50,
    minimum: 10,
  })
  @IsOptional()
  @IsInt()
  @Min(10)
  tabuTenure?: number;

  @ApiPropertyOptional({
    description: 'Maximum tabu list size',
    example: 1000,
    minimum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(100)
  maxTabuListSize?: number;

  @ApiPropertyOptional({
    description: 'Enable aspiration criteria',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  aspirationEnabled?: boolean;

  @ApiPropertyOptional({
    description: 'Enable intensification phase',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  enableIntensification?: boolean;

  @ApiPropertyOptional({
    description: 'Intensification iterations',
    example: 2000,
    minimum: 500,
  })
  @IsOptional()
  @IsInt()
  @Min(500)
  intensificationIterations?: number;

  @ApiPropertyOptional({
    description: 'Maximum number of intensification attempts',
    example: 3,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxIntensificationAttempts?: number;

  @ApiPropertyOptional({
    description: 'Stagnation limit during intensification',
    example: 300,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  intensificationStagnationLimit?: number;

  @ApiPropertyOptional({
    description: 'Intensification start temperature mode',
    enum: ['phase1-end', 'initial-reset'],
    example: 'phase1-end',
  })
  @IsOptional()
  @IsIn(['phase1-end', 'initial-reset'])
  intensificationStartTemperatureMode?: 'phase1-end' | 'initial-reset';

  @ApiPropertyOptional({
    description: 'Multiplier for intensification start temperature',
    example: 1.0,
    minimum: 0.000001,
  })
  @IsOptional()
  @IsNumber()
  @Min(0.000001)
  intensificationStartTempMultiplier?: number;

  @ApiPropertyOptional({
    description: 'Cap ratio for intensification start temperature',
    example: 1.0,
    minimum: 0.000001,
  })
  @IsOptional()
  @IsNumber()
  @Min(0.000001)
  intensificationStartTempCapRatio?: number;

  @ApiPropertyOptional({
    description: 'Use tabu gating during intensification',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  intensificationUseTabu?: boolean;

  @ApiPropertyOptional({
    description: 'Targeted operator names for intensification',
    type: [String],
    example: ['Fix Room Conflict', 'Fix Lecturer Conflict'],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  intensificationTargetedOperatorNames?: string[];

  @ApiPropertyOptional({
    description: 'Selection rate for targeted operators in intensification',
    example: 0.7,
    minimum: 0,
    maximum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  intensificationTargetedSelectionRate?: number;

  @ApiPropertyOptional({
    description: 'Early stop threshold for no best-improve iterations in intensification',
    example: 800,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  intensificationEarlyStopNoBestImproveIterations?: number;

  @ApiPropertyOptional({
    description: 'Global intensification budget as fraction of maxIterations',
    example: 0.25,
    minimum: 0.000001,
    maximum: 1,
  })
  @IsOptional()
  @IsNumber()
  @Min(0.000001)
  @Max(1)
  intensificationBudgetFractionOfMaxIterations?: number;

  @ApiPropertyOptional({
    description: 'Log progress every N iterations',
    example: 500,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  logInterval?: number;

  @ApiPropertyOptional({
    description:
      "Operator selection mode (canonical: 'hybrid' | 'roulette-wheel'). Legacy 'adaptive'/'random' are accepted and normalized.",
    enum: CANONICAL_OPERATOR_SELECTION_MODES,
    example: 'hybrid',
  })
  @IsOptional()
  @IsIn([
    ...CANONICAL_OPERATOR_SELECTION_MODES,
    ...LEGACY_OPERATOR_SELECTION_MODES,
  ])
  operatorSelectionMode?:
    | (typeof CANONICAL_OPERATOR_SELECTION_MODES)[number]
    | (typeof LEGACY_OPERATOR_SELECTION_MODES)[number];
}

export class OptimizationPlacementIssueDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: OptimizationPlacementIssueType })
  type!: OptimizationPlacementIssueType;

  @ApiProperty({ enum: OptimizationPlacementIssueSeverity })
  severity!: OptimizationPlacementIssueSeverity;

  @ApiProperty()
  courseCode!: string;

  @ApiProperty()
  courseName!: string;

  @ApiPropertyOptional()
  className?: string | null;

  @ApiPropertyOptional()
  prodi?: string | null;

  @ApiPropertyOptional()
  classType?: string | null;

  @ApiProperty({ type: [String] })
  lecturerCodes!: string[];

  @ApiPropertyOptional()
  roomCode?: string | null;

  @ApiPropertyOptional()
  day?: string | null;

  @ApiPropertyOptional()
  startTime?: string | null;

  @ApiPropertyOptional()
  endTime?: string | null;

  @ApiProperty()
  reason!: string;

  @ApiPropertyOptional()
  details?: Record<string, unknown> | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional()
  resolvedAt?: Date | null;

  @ApiPropertyOptional()
  resolvedBy?: string | null;

  @ApiPropertyOptional()
  resolvedScheduleEntryId?: string | null;

  @ApiPropertyOptional()
  repair?: Record<string, unknown>;
}

export class RunOptimizationDto {
  @ApiProperty({
    description: 'Optimization name',
    example: 'Optimization Run - March 2024',
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Algorithm type',
    enum: AlgorithmType,
    example: AlgorithmType.HYBRID,
  })
  @IsEnum(AlgorithmType)
  algorithmType: AlgorithmType;

  @ApiPropertyOptional({
    description: 'Optimization preset resolved by the backend',
    enum: OptimizationPreset,
    example: OptimizationPreset.FAST,
  })
  @IsOptional()
  @IsEnum(OptimizationPreset)
  preset?: OptimizationPreset;

  @ApiPropertyOptional({
    description: 'Optimization parameters',
    type: OptimizationParamsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => OptimizationParamsDto)
  parameters?: OptimizationParamsDto;

}

export class OptimizationFiltersDto {
  @ApiPropertyOptional({
    description: 'Filter by algorithm type',
    enum: AlgorithmType,
    example: AlgorithmType.HYBRID,
  })
  @IsOptional()
  @IsEnum(AlgorithmType)
  algorithmType?: AlgorithmType;

  @ApiPropertyOptional({
    description: 'Filter by status',
    enum: OptimizationStatus,
    example: OptimizationStatus.COMPLETED,
  })
  @IsOptional()
  @IsEnum(OptimizationStatus)
  status?: OptimizationStatus;

  @ApiPropertyOptional({
    description: 'Page number (1-based)',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Number of items per page',
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class OptimizationProgressDto {
  @ApiProperty({ description: 'Current iteration' })
  iteration: number;

  @ApiProperty({ description: 'Total iterations' })
  totalIterations: number;

  @ApiProperty({ description: 'Current cost/fitness value' })
  cost: number;

  @ApiProperty({ description: 'Best cost achieved so far' })
  bestCost?: number;

  @ApiProperty({ description: 'Current temperature (for SA)' })
  temperature?: number;

  @ApiProperty({ description: 'Number of hard constraint violations' })
  hardViolations: number;

  @ApiProperty({ description: 'Number of soft constraint violations' })
  softViolations: number;

  @ApiProperty({ description: 'Number of tabu hits/rejections (v2.4.0)' })
  tabuHits?: number;

  @ApiProperty({ description: 'Current tabu list size (v2.4.0)' })
  tabuSize?: number;

  @ApiProperty({ description: 'Current tabu list size (legacy)' })
  tabuListSize?: number;

  @ApiProperty({ description: 'Percentage complete' })
  progress: number;

  @ApiProperty({ description: 'Current status' })
  status: string;

  @ApiProperty({ description: 'Elapsed time in milliseconds' })
  elapsedTime: number;

  @ApiProperty({ description: 'Estimated time remaining in milliseconds' })
  estimatedTimeRemaining: number;

  // v2.4.0: Additional real-time metrics
  @ApiPropertyOptional({ description: 'Initial cost (v2.4.0)' })
  initialCost?: number;

  @ApiPropertyOptional({ description: 'Improvement percentage (v2.4.0)' })
  improvement?: number;

  @ApiPropertyOptional({ description: 'Accepted moves (v2.4.0)' })
  acceptedMoves?: number;

  @ApiPropertyOptional({ description: 'Rejected moves (v2.4.0)' })
  rejectedMoves?: number;

  @ApiPropertyOptional({ description: 'Total reheats (v2.4.0)' })
  totalReheats?: number;

  @ApiPropertyOptional({ description: 'Convergence iteration (v2.4.0)' })
  convergenceIteration?: number;

  @ApiPropertyOptional({ description: 'Stagnation count (v2.4.0)' })
  stagnationCount?: number;

  @ApiPropertyOptional({ description: 'Current phase (v2.4.0)' })
  phase?: string;
}

export class OptimizationIterationDto {
  @ApiProperty({ description: 'Iteration number' })
  iteration: number;

  @ApiProperty({ description: 'Current cost at this iteration' })
  currentCost: number;

  @ApiProperty({ description: 'Best cost achieved up to this iteration' })
  bestCost: number;

  @ApiProperty({
    description: 'Temperature at this iteration (for SA)',
    required: false,
  })
  temperature?: number;

  @ApiProperty({ description: 'Number of hard constraint violations' })
  hardViolations: number;

  @ApiProperty({ description: 'Number of soft constraint violations' })
  softViolations: number;

  @ApiProperty({ description: 'Tabu hits/rejections at this iteration (v2.4.0)' })
  tabuHits?: number;

  @ApiProperty({ description: 'Tabu list size at this iteration (v2.4.0)' })
  tabuSize?: number;

  @ApiProperty({ description: 'Tabu list size at this iteration (legacy)' })
  tabuListSize?: number;

  @ApiProperty({ description: 'Whether the move was accepted' })
  accepted: boolean;
}

export class OptimizationMetricsDto {
  @ApiProperty({ description: 'Final cost' })
  finalCost: number;

  @ApiProperty({ description: 'Initial cost' })
  initialCost: number;

  @ApiProperty({ description: 'Improvement percentage' })
  improvement: number;

  @ApiProperty({ description: 'Hard constraint violations' })
  hardViolations: number;

  @ApiProperty({ description: 'Soft constraint violations' })
  softViolations: number;

  @ApiProperty({ description: 'Total iterations' })
  totalIterations: number;

  @ApiProperty({ description: 'Total reheats' })
  totalReheats: number;

  @ApiProperty({ description: 'Total tabu hits (rejections) (v2.4.0)' })
  tabuHits: number;

  @ApiProperty({ description: 'Final tabu list size (v2.4.0)' })
  tabuSize?: number;

  @ApiProperty({ description: 'Number of accepted moves' })
  acceptedMoves: number;

  @ApiProperty({ description: 'Number of rejected moves' })
  rejectedMoves: number;

  @ApiProperty({ description: 'Duration in HH:MM:SS format' })
  duration: string;

  @ApiProperty({ description: 'Iteration where convergence occurred' })
  convergenceIteration: number;
}

export class OptimizationResultSummaryDto {
  @ApiProperty({ description: 'Optimization result ID' })
  id: string;

  @ApiProperty({ description: 'Optimization name' })
  name: string;

  @ApiProperty({ description: 'Algorithm type' })
  algorithmType: AlgorithmType;

  @ApiProperty({ description: 'Current status' })
  status: OptimizationStatus;

  @ApiProperty({ description: 'Final cost (if completed)' })
  finalCost?: number;

  @ApiProperty({ description: 'Hard constraint violations' })
  hardViolations: number;

  @ApiProperty({ description: 'Soft constraint violations' })
  softViolations: number;

  @ApiProperty({ description: 'Execution time in milliseconds' })
  executionTime?: number;

  @ApiProperty({ description: 'Total iterations' })
  iterations?: number;

  @ApiProperty({ description: 'Creation date' })
  createdAt: Date;
}

export class OptimizationResultDetailDto extends OptimizationResultSummaryDto {
  @ApiProperty({ description: 'Optimization configuration', required: false })
  config?: OptimizationParamsDto;

  @ApiProperty({
    description: 'Detailed metrics',
    type: OptimizationMetricsDto,
  })
  metrics: OptimizationMetricsDto;

  @ApiProperty({
    description: 'Iteration history data',
    type: [OptimizationIterationDto],
  })
  history: OptimizationIterationDto[];
}

export class PaginationMetaDto {
  @ApiProperty({ description: 'Current page number' })
  page: number;

  @ApiProperty({ description: 'Number of items per page' })
  pageSize: number;

  @ApiProperty({ description: 'Total number of items' })
  totalItems: number;

  @ApiProperty({ description: 'Total number of pages' })
  totalPages: number;

  @ApiProperty({ description: 'Whether there is a next page' })
  hasNextPage: boolean;

  @ApiProperty({ description: 'Whether there is a previous page' })
  hasPreviousPage: boolean;
}

export class PaginatedOptimizationResponseDto {
  @ApiProperty({
    description: 'List of optimization results',
    type: [OptimizationResultSummaryDto],
  })
  data: any[];

  @ApiProperty({ description: 'Pagination metadata', type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
