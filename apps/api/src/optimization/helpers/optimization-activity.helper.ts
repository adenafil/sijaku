import { ActivityType } from '@sijaku/database';

import { algorithmToReadable } from '../../common/activity-log.helpers';

type OptimizationActivitySource = {
  id: string;
  name: string;
  algorithmType: string;
};

type OptimizationActor = {
  actorName?: string | null;
};

export type OptimizationActivityPayload = {
  type: ActivityType;
  description: string;
  metadata: {
    entityType: 'optimization';
    entityId: string;
    entityLabel: string;
    action: string;
    actorName?: string | null;
    details: Record<string, unknown>;
  };
};

export function buildOptimizationStartedActivity(
  optimization: OptimizationActivitySource,
): OptimizationActivityPayload {
  return {
    type: ActivityType.OPTIMIZATION_STARTED,
    description: `Optimization started: ${optimization.name} (${algorithmToReadable(optimization.algorithmType)})`,
    metadata: {
      entityType: 'optimization',
      entityId: optimization.id,
      entityLabel: optimization.name,
      action: 'start',
      details: {
        optimizationId: optimization.id,
        name: optimization.name,
        algorithmType: optimization.algorithmType,
      },
    },
  };
}

export function buildOptimizationCancelledActivity(
  optimization: OptimizationActivitySource,
  actor?: OptimizationActor,
): OptimizationActivityPayload {
  return {
    type: ActivityType.OPTIMIZATION_CANCELLED,
    description: `Optimization cancelled: ${optimization.name}`,
    metadata: {
      entityType: 'optimization',
      entityId: optimization.id,
      entityLabel: optimization.name,
      action: 'cancel',
      actorName: actor?.actorName ?? null,
      details: {
        optimizationId: optimization.id,
        name: optimization.name,
        algorithmType: optimization.algorithmType,
      },
    },
  };
}

export function buildOptimizationDeletedActivity(
  optimization: OptimizationActivitySource,
  actor?: OptimizationActor,
): OptimizationActivityPayload {
  return {
    type: ActivityType.OPTIMIZATION_DELETED,
    description: `Optimization deleted: ${optimization.name}`,
    metadata: {
      entityType: 'optimization',
      entityId: optimization.id,
      entityLabel: optimization.name,
      action: 'delete',
      actorName: actor?.actorName ?? null,
      details: {
        optimizationId: optimization.id,
        name: optimization.name,
        algorithmType: optimization.algorithmType,
      },
    },
  };
}

export function buildOptimizationRetriedActivity(
  optimization: OptimizationActivitySource,
  actor?: OptimizationActor,
): OptimizationActivityPayload {
  return {
    type: ActivityType.OPTIMIZATION_RETRIED,
    description: `Optimization retried: ${optimization.name}`,
    metadata: {
      entityType: 'optimization',
      entityId: optimization.id,
      entityLabel: optimization.name,
      action: 'retry',
      actorName: actor?.actorName ?? null,
      details: {
        optimizationId: optimization.id,
        name: optimization.name,
        algorithmType: optimization.algorithmType,
      },
    },
  };
}
