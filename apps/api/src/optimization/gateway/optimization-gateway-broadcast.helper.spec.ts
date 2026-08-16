import {
  buildOptimizationCompletedPayload,
  buildOptimizationErrorPayload,
  buildOptimizationProgressPayload,
  buildOptimizationStatusChangedPayload,
} from './optimization-gateway-broadcast.helper';

describe('optimization gateway broadcast helper', () => {
  it('maps cancelled progress to status changed only', () => {
    expect(
      buildOptimizationProgressPayload(
        'job-1',
        { status: 'CANCELLED', iteration: 10 },
        123,
      ),
    ).toEqual({
      progressPayload: null,
      statusPayload: {
        optimizationId: 'job-1',
        status: 'CANCELLED',
        timestamp: 123,
      },
    });
  });

  it('defaults numeric progress metrics to zero', () => {
    expect(
      buildOptimizationProgressPayload('job-1', {}, 123).progressPayload,
    ).toMatchObject({
      optimizationId: 'job-1',
      tabuHits: 0,
      tabuSize: 0,
      initialCost: 0,
      improvement: 0,
      acceptedMoves: 0,
      rejectedMoves: 0,
      totalReheats: 0,
      convergenceIteration: 0,
      stagnationCount: 0,
      phase: 'unknown',
    });
  });

  it('detects completedEarly for completion payloads', () => {
    expect(
      buildOptimizationCompletedPayload(
        'job-1',
        { fitness: 10, iterations: 9, maxIterations: 10, executionTime: 500 },
        123,
      ),
    ).toEqual({
      completedPayload: {
        optimizationId: 'job-1',
        finalCost: 10,
        totalIterations: 9,
        configuredMaxIterations: 10,
        completedEarly: true,
        duration: 500,
        timestamp: 123,
      },
      statusPayload: {
        optimizationId: 'job-1',
        status: 'COMPLETED',
        timestamp: 123,
      },
    });
  });

  it('maps cancelled completion return values to cancelled status', () => {
    expect(
      buildOptimizationCompletedPayload('job-1', { cancelled: true }, 123),
    ).toEqual({
      completedPayload: null,
      statusPayload: {
        optimizationId: 'job-1',
        status: 'CANCELLED',
        timestamp: 123,
      },
    });
  });

  it('builds status and error payloads', () => {
    expect(
      buildOptimizationStatusChangedPayload('job-1', 'FAILED', 123),
    ).toEqual({
      optimizationId: 'job-1',
      status: 'FAILED',
      timestamp: 123,
    });
    expect(buildOptimizationErrorPayload('job-1', 'boom', 123)).toEqual({
      optimizationId: 'job-1',
      error: 'boom',
      timestamp: 123,
    });

    expect(
      buildOptimizationErrorPayload('job-1', 'infeasible', 123, {
        name: 'Semester Genap',
        failureCode: 'INITIAL_SOLUTION_INFEASIBLE',
        unplacedCount: 4,
      }),
    ).toEqual({
      optimizationId: 'job-1',
      error: 'infeasible',
      timestamp: 123,
      name: 'Semester Genap',
      failureCode: 'INITIAL_SOLUTION_INFEASIBLE',
      unplacedCount: 4,
    });
  });
});
