import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import type { QueueEvents } from 'bullmq';
import { OptimizationService } from '../optimization.service';
import { RunOptimizationDto } from '../dto/optimization.dto';
import type { OptimizationFiltersDto } from '../dto/optimization.dto';
import { getAuthenticatedUserFromSocket } from './optimization-gateway-auth.helper';
import { validateDto } from './optimization-gateway-validation.helper';
import {
  buildGatewayError,
  optimizationRoom,
  shouldThrottleBroadcast,
} from './optimization-gateway-events.helper';
import {
  buildOptimizationCompletedPayload,
  buildOptimizationErrorPayload,
  buildOptimizationProgressPayload,
  buildOptimizationStatusChangedPayload,
} from './optimization-gateway-broadcast.helper';
import {
  removeClientSubscription,
  subscribeClientToOptimization,
  unsubscribeClientFromOptimization,
} from './optimization-gateway-subscription.helper';
import { createOptimizationQueueEvents } from './optimization-gateway-queue-events.helper';
import type {
  AuthenticatedSocketUser,
  CancelOptimizationPayload,
  DeleteOptimizationPayload,
  OptimizationCompletionEventPayload,
  OptimizationDetailPayload,
  OptimizationListPayload,
  OptimizationProgressEventPayload,
} from './optimization-gateway.types';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/optimization',
})
export class OptimizationGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(OptimizationGateway.name);
  private queueEvents: QueueEvents | null = null;
  private connectedClients = new Map<string, Socket>();
  private clientSubscriptions = new Map<string, string>(); // clientId -> optimizationId
  private authenticatedUsers = new Map<string, AuthenticatedSocketUser>(); // clientId -> user

  // Throttling: track last broadcast time per optimization
  // Match worker logInterval (500ms) for real-time updates
  private lastBroadcastTime = new Map<string, number>();
  private readonly THROTTLE_MS = 500; // Match worker logInterval for real-time updates

  constructor(private readonly optimizationService: OptimizationService) {
    this.initializeQueueEvents();
  }

  private initializeQueueEvents() {
    try {
      this.queueEvents = createOptimizationQueueEvents();

      // Listen for progress events
      this.queueEvents.on('progress', ({ jobId, data }) => {
        this.broadcastProgress(
          jobId,
          data as OptimizationProgressEventPayload,
        );
      });

      // Listen for completed events
      this.queueEvents.on('completed', ({ jobId, returnvalue }) => {
        this.broadcastCompletion(
          jobId,
          returnvalue as OptimizationCompletionEventPayload,
        );
      });

      // Listen for failed events
      this.queueEvents.on('failed', ({ jobId, failedReason }) => {
        this.broadcastFailure(jobId, failedReason);
      });

      this.logger.log('Queue events initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize queue events:', error);
    }
  }

  async handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    this.connectedClients.set(client.id, client);

    try {
      const user = await getAuthenticatedUserFromSocket(client);
      if (user) {
        this.authenticatedUsers.set(client.id, user);
        this.logger.log(`Client ${client.id} authenticated as ${user.email}`);
      }
    } catch (error) {
      this.logger.debug(`Client ${client.id} connected without auth`);
    }

    // Send connection acknowledgment
    client.emit('connected', {
      clientId: client.id,
      authenticated: this.authenticatedUsers.has(client.id),
      message: 'Connected to optimization gateway',
    });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.connectedClients.delete(client.id);
    removeClientSubscription(this.clientSubscriptions, client.id);
    this.authenticatedUsers.delete(client.id);
  }

  private getAuthenticatedUser(client: Socket): AuthenticatedSocketUser | null {
    return this.authenticatedUsers.get(client.id) || null;
  }

  @SubscribeMessage('subscribe-optimization')
  handleSubscribe(
    @MessageBody() data: { optimizationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const { optimizationId } = data;

    if (!optimizationId) {
      client.emit('error', { message: 'optimizationId is required' });
      return;
    }

    subscribeClientToOptimization(
      this.clientSubscriptions,
      client,
      optimizationId,
    );

    this.logger.log(
      `Client ${client.id} subscribed to optimization ${optimizationId}`,
    );

    client.emit('subscribed', {
      optimizationId,
      message: `Subscribed to optimization ${optimizationId}`,
    });
  }

  @SubscribeMessage('unsubscribe-optimization')
  handleUnsubscribe(
    @MessageBody() data: { optimizationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const { optimizationId } = data;

    unsubscribeClientFromOptimization(
      this.clientSubscriptions,
      client,
      optimizationId,
    );

    this.logger.log(
      `Client ${client.id} unsubscribed from optimization ${optimizationId}`,
    );

    client.emit('unsubscribed', {
      optimizationId,
      message: `Unsubscribed from optimization ${optimizationId}`,
    });
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket) {
    client.emit('pong', { timestamp: Date.now() });
  }

  // ── New CRUD Event Handlers ──────────────────────────────────────────

  @SubscribeMessage('get-optimizations')
  async handleGetOptimizations(
    @MessageBody() data: OptimizationListPayload,
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const result = await this.optimizationService.findAll(data as OptimizationFiltersDto);
      client.emit('optimizations-list', result);
    } catch (error) {
      client.emit('optimizations-list', {
        ...buildGatewayError(
          error instanceof Error ? error.message : 'Failed to fetch optimizations',
        ),
      });
    }
  }

  @SubscribeMessage('get-optimization')
  async handleGetOptimization(
    @MessageBody() data: OptimizationDetailPayload,
    @ConnectedSocket() client: Socket,
  ) {
    try {
      if (!data?.id) {
        client.emit('optimization-detail', buildGatewayError('id is required'));
        return;
      }
      const result = await this.optimizationService.getResultWithHistory(data.id);
      client.emit('optimization-detail', result);
    } catch (error) {
      client.emit('optimization-detail', {
        ...buildGatewayError(
          error instanceof Error ? error.message : 'Failed to fetch optimization',
        ),
      });
    }
  }

  @SubscribeMessage('run-optimization')
  async handleRunOptimization(
    @MessageBody() data: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      client.emit('optimization-started', {
        ...buildGatewayError('Authentication required to run optimization'),
      });
      return;
    }

    try {
      const validated = await validateDto(RunOptimizationDto, data);
      if (!validated.data) {
        client.emit('optimization-started', {
          ...buildGatewayError(validated.error || 'Invalid payload'),
        });
        return;
      }

      const result = await this.optimizationService.runOptimization(user.id, validated.data);
      client.emit('optimization-started', result);

      // Broadcast to all clients that the list has changed
      this.server.emit('optimizations-list-updated');
    } catch (error) {
      this.logger.error('run-optimization WS handler failed', error);
      client.emit('optimization-started', {
        ...buildGatewayError(
          error instanceof Error ? error.message : 'Failed to run optimization',
        ),
      });
    }
  }

  @SubscribeMessage('cancel-optimization')
  async handleCancelOptimization(
    @MessageBody() data: CancelOptimizationPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      client.emit('optimization-cancelled', {
        ...buildGatewayError('Authentication required to cancel optimization'),
      });
      return;
    }

    try {
      if (!data?.id) {
        client.emit('optimization-cancelled', buildGatewayError('id is required'));
        return;
      }
      const result = await this.optimizationService.cancelOptimization(data.id);
      client.emit('optimization-cancelled', result);

      // Notify the optimization room about status change
      this.server
        .to(optimizationRoom(data.id))
        .emit(
          'optimization-status-changed',
          buildOptimizationStatusChangedPayload(data.id, 'CANCELLED', Date.now()),
        );

      // Broadcast to all clients that the list has changed
      this.server.emit('optimizations-list-updated');
    } catch (error) {
      client.emit('optimization-cancelled', {
        ...buildGatewayError(
          error instanceof Error ? error.message : 'Failed to cancel optimization',
        ),
      });
    }
  }

  @SubscribeMessage('delete-optimization')
  async handleDeleteOptimization(
    @MessageBody() data: DeleteOptimizationPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      client.emit('optimization-deleted', {
        ...buildGatewayError('Authentication required to delete optimization'),
      });
      return;
    }

    try {
      if (!data?.id) {
        client.emit('optimization-deleted', buildGatewayError('id is required'));
        return;
      }
      await this.optimizationService.remove(data.id);
      client.emit('optimization-deleted', { id: data.id, success: true });

      // Broadcast to all clients that the list has changed
      this.server.emit('optimizations-list-updated');
    } catch (error) {
      client.emit('optimization-deleted', {
        ...buildGatewayError(
          error instanceof Error ? error.message : 'Failed to delete optimization',
        ),
      });
    }
  }

  // ── Existing Broadcast Methods ───────────────────────────────────────

  /**
   * Broadcast progress update to subscribed clients with throttling
   */
  private broadcastProgress(
    jobId: string,
    data: OptimizationProgressEventPayload,
  ) {
    const now = Date.now();
    const payload = buildOptimizationProgressPayload(jobId, data, now);
    const room = optimizationRoom(jobId);

    if (payload.statusPayload) {
      this.server
        .to(room)
        .emit('optimization-status-changed', payload.statusPayload);
      this.server.emit('optimizations-list-updated');
      this.lastBroadcastTime.delete(jobId);
      return;
    }

    const lastTime = this.lastBroadcastTime.get(jobId);

    if (shouldThrottleBroadcast(lastTime, now, this.THROTTLE_MS)) {
      return;
    }

    this.lastBroadcastTime.set(jobId, now);
    this.server.to(room).emit('optimization-progress', payload.progressPayload);

    this.logger.debug(`Progress broadcast for job ${jobId}:`, data);
  }

  /**
   * Broadcast completion to subscribed clients
   */
  private broadcastCompletion(
    jobId: string,
    result: OptimizationCompletionEventPayload,
  ) {
    const room = optimizationRoom(jobId);
    const payload = buildOptimizationCompletedPayload(jobId, result, Date.now());

    if (payload.statusPayload.status === 'CANCELLED') {
      this.server
        .to(room)
        .emit('optimization-status-changed', payload.statusPayload);
      this.server.emit('optimizations-list-updated');
      this.lastBroadcastTime.delete(jobId);
      return;
    }

    this.server.to(room).emit('optimization-completed', payload.completedPayload);

    // Notify status change
    this.server
      .to(room)
      .emit('optimization-status-changed', payload.statusPayload);

    // Broadcast list update signal
    this.server.emit('optimizations-list-updated');

    // Cleanup throttle tracking
    this.lastBroadcastTime.delete(jobId);

    this.logger.log(`Optimization ${jobId} completed`);
  }

  /**
   * Broadcast failure to subscribed clients
   */
  private broadcastFailure(jobId: string, error: string) {
    const room = optimizationRoom(jobId);
    const timestamp = Date.now();

    this.server
      .to(room)
      .emit('optimization-error', buildOptimizationErrorPayload(jobId, error, timestamp));

    // Notify status change
    this.server
      .to(room)
      .emit(
        'optimization-status-changed',
        buildOptimizationStatusChangedPayload(jobId, 'FAILED', timestamp),
      );

    // Broadcast list update signal
    this.server.emit('optimizations-list-updated');

    // Cleanup throttle tracking
    this.lastBroadcastTime.delete(jobId);

    this.logger.error(`Optimization ${jobId} failed:`, error);
  }

  /**
   * Public method to emit events (for use by other services)
   */
  emitToOptimization(
    optimizationId: string,
    event: string,
    data: Record<string, unknown>,
  ) {
    const room = optimizationRoom(optimizationId);
    this.server.to(room).emit(event, {
      optimizationId,
      ...data,
      timestamp: Date.now(),
    });
  }

  /**
   * Broadcast to all connected clients
   */
  broadcastToAll(event: string, data: Record<string, unknown>) {
    this.server.emit(event, {
      ...data,
      timestamp: Date.now(),
    });
  }

  /**
   * Get connected clients count
   */
  getConnectedClientsCount(): number {
    return this.connectedClients.size;
  }

  /**
   * Cleanup on module destroy
   */
  onModuleDestroy() {
    if (this.queueEvents) {
      this.queueEvents.close();
    }
  }
}
