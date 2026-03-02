import { AlgorithmType, OptimizationStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsBoolean,
  Min,
  Max,
  IsInt,
} from 'class-validator';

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
    maximum: 100000,
  })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(100000)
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
    maximum: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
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
    description: 'Optimization parameters',
    type: OptimizationParamsDto,
  })
  @IsOptional()
  parameters?: OptimizationParamsDto;

  @ApiPropertyOptional({
    description: 'Clear existing optimized schedules before running',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  clearExisting?: boolean;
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
    description: 'Filter by applied to schedule',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  appliedToSchedule?: boolean;
}

export class ApplyOptimizationDto {
  @ApiPropertyOptional({
    description: 'Clear existing optimized schedules before applying',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  clearExisting?: boolean;
}

export class OptimizationProgressDto {
  @ApiProperty({ description: 'Current iteration' })
  iteration: number;

  @ApiProperty({ description: 'Total iterations' })
  totalIterations: number;

  @ApiProperty({ description: 'Current cost/fitness value' })
  cost: number;

  @ApiProperty({ description: 'Current temperature (for SA)' })
  temperature?: number;

  @ApiProperty({ description: 'Number of hard constraint violations' })
  hardViolations: number;

  @ApiProperty({ description: 'Number of soft constraint violations' })
  softViolations: number;

  @ApiProperty({ description: 'Number of tabu hits (for TS)' })
  tabuHits?: number;

  @ApiProperty({ description: 'Percentage complete' })
  progress: number;

  @ApiProperty({ description: 'Current status' })
  status: string;

  @ApiProperty({ description: 'Elapsed time in milliseconds' })
  elapsedTime: number;

  @ApiProperty({ description: 'Estimated time remaining in milliseconds' })
  estimatedTimeRemaining: number;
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

  @ApiProperty({ description: 'Whether applied to schedule' })
  appliedToSchedule: boolean;

  @ApiProperty({ description: 'Creation date' })
  createdAt: Date;
}
