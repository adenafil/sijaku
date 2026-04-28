import { OptimizationStatus } from '@sijaku/database';
import {
  calculateOptimizationProgress,
  parseRedisProgress,
} from './optimization-progress.helper';
import { OptimizationProgressCalculationInput } from '../types/optimization-internal.types';

describe('optimization progress helper', () => {
  const baseInput: OptimizationProgressCalculationInput = {
    result: {
      status: OptimizationStatus.RUNNING,
      parameters: { maxIterations: 100 },
      initialCost: null,
      hardViolations: 3,
      softViolations: 4,
      executionTime: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      acceptedMoves: null,
      rejectedMoves: null,
      totalReheats: 0,
    },
    latestIteration: {
      iteration: 10,
      cost: 100,
      bestCost: 80,
      temperature: 50,
      hardViolations: 2,
      softViolations: 3,
      tabuHits: 1,
      tabuSize: 5,
      tabuListSize: 5,
      createdAt: new Date('2026-01-01T00:00:10Z'),
    },
    redisProgress: null,
    jobState: 'active',
  };

  it('lets terminal DB cancelled status win over active BullMQ state', () => {
    const progress = calculateOptimizationProgress({
      ...baseInput,
      result: {
        ...baseInput.result,
        status: OptimizationStatus.CANCELLED,
      },
    });

    expect(progress.status).toBe(OptimizationStatus.CANCELLED);
  });

  it('prefers Redis progress over latest persisted iteration', () => {
    const progress = calculateOptimizationProgress({
      ...baseInput,
      redisProgress: {
        iteration: 25,
        cost: 70,
        bestCost: 60,
        hardViolations: 1,
        softViolations: 2,
        timestamp: new Date('2026-01-01T00:00:20Z').getTime(),
      },
    });

    expect(progress.iteration).toBe(25);
    expect(progress.cost).toBe(70);
    expect(progress.bestCost).toBe(60);
    expect(progress.hardViolations).toBe(1);
  });

  it('keeps fallback initial cost and improvement behavior', () => {
    const progress = calculateOptimizationProgress(baseInput);

    expect(progress.initialCost).toBe(100);
    expect(progress.improvement).toBe(20);
  });

  it('caps progress at 100', () => {
    const progress = calculateOptimizationProgress({
      ...baseInput,
      latestIteration: {
        ...baseInput.latestIteration!,
        iteration: 250,
      },
    });

    expect(progress.progress).toBe(100);
  });

  it('parses valid Redis progress JSON and rejects null', () => {
    expect(parseRedisProgress('{"iteration":12}')).toEqual({ iteration: 12 });
    expect(parseRedisProgress(null)).toBeNull();
  });
});
