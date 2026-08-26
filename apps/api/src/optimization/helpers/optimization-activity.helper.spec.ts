import { ActivityType, AlgorithmType } from '@sijaku/database';

import {
  buildOptimizationCancelledActivity,
  buildOptimizationDeletedActivity,
  buildOptimizationRetriedActivity,
  buildOptimizationStartedActivity,
} from './optimization-activity.helper';

describe('optimization activity helper', () => {
  const optimization = {
    id: 'opt-1',
    name: 'Run 1',
    algorithmType: AlgorithmType.HYBRID,
  };

  it('builds stable started activity metadata', () => {
    const activity = buildOptimizationStartedActivity(optimization);

    expect(activity.type).toBe(ActivityType.OPTIMIZATION_STARTED);
    expect(activity.description).toBe(
      'Optimization started: Run 1 (Hybrid (SA + TS))',
    );
    expect(activity.metadata.details).toMatchObject({
      optimizationId: 'opt-1',
      name: 'Run 1',
      algorithmType: AlgorithmType.HYBRID,
    });
  });

  it('uses readable labels for SA-only and legacy Tabu Search activities', () => {
    expect(
      buildOptimizationStartedActivity({
        ...optimization,
        algorithmType: AlgorithmType.SA,
      }).description,
    ).toBe('Optimization started: Run 1 (SA Only)');
    expect(
      buildOptimizationStartedActivity({
        ...optimization,
        algorithmType: 'TABU_SEARCH',
      }).description,
    ).toBe('Optimization started: Run 1 (Tabu Search)');
  });

  it('builds stable cancelled, deleted, and retried activity metadata', () => {
    expect(
      buildOptimizationCancelledActivity(optimization, { actorName: 'Admin' }),
    ).toMatchObject({
      type: ActivityType.OPTIMIZATION_CANCELLED,
      description: 'Optimization cancelled: Run 1',
      metadata: { action: 'cancel', actorName: 'Admin' },
    });
    expect(buildOptimizationDeletedActivity(optimization)).toMatchObject({
      type: ActivityType.OPTIMIZATION_DELETED,
      description: 'Optimization deleted: Run 1',
      metadata: { action: 'delete' },
    });
    expect(buildOptimizationRetriedActivity(optimization)).toMatchObject({
      type: ActivityType.OPTIMIZATION_RETRIED,
      description: 'Optimization retried: Run 1',
      metadata: { action: 'retry' },
    });
  });

});
