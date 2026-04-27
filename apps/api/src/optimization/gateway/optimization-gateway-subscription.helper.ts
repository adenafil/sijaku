import type { Socket } from 'socket.io';

import { optimizationRoom } from './optimization-gateway-events.helper';

export function subscribeClientToOptimization(
  subscriptions: Map<string, string>,
  client: Socket,
  optimizationId: string,
) {
  client.join(optimizationRoom(optimizationId));
  subscriptions.set(client.id, optimizationId);
}

export function unsubscribeClientFromOptimization(
  subscriptions: Map<string, string>,
  client: Socket,
  optimizationId?: string,
) {
  if (optimizationId) {
    client.leave(optimizationRoom(optimizationId));
  }
  subscriptions.delete(client.id);
}

export function removeClientSubscription(
  subscriptions: Map<string, string>,
  clientId: string,
) {
  subscriptions.delete(clientId);
}
