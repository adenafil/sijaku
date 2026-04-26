import { OptimizationGatewayErrorPayload } from './optimization-gateway.types';

export function optimizationRoom(optimizationId: string) {
  return `optimization:${optimizationId}`;
}

export function buildGatewayError(
  message: string,
): OptimizationGatewayErrorPayload {
  return { error: true, message };
}

/**
 * Returns true when a broadcast should be suppressed for the configured
 * interval, matching the worker progress cadence.
 */
export function shouldThrottleBroadcast(
  lastBroadcastAt: number | undefined,
  now: number,
  throttleMs: number,
) {
  return now - (lastBroadcastAt ?? 0) < throttleMs;
}
