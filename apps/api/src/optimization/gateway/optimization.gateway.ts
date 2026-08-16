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
import { QueueEvents } from 'bullmq';
import { OptimizationService } from '../optimization.service';
import { RunOptimizationDto } from '../dto/optimization.dto';
import type { OptimizationFiltersDto } from '../dto/optimization.dto';
import { auth } from '../../auth/auth';
import { validateDto } from './optimization-gateway-validation.helper';
import {
  buildOptimizationCompletedPayload,
  buildOptimizationErrorPayload,
  buildOptimizationProgressPayload,
  buildOptimizationStatusChangedPayload,
} from './optimization-gateway-broadcast.helper';
import type {
  AuthenticatedSocketUser,
  CancelOptimizationPayload,
  DeleteOptimizationPayload,
  OptimizationCompletionEventPayload,
  OptimizationDetailPayload,
  OptimizationListPayload,
  OptimizationProgressEventPayload,
} from './optimization-gateway.types';
import { getCorsOrigins } from '../../config/runtime-env';

@WebSocketGateway({
  cors: {
    origin: getCorsOrigins(),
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

  // Throttling: track last broadcast time per optimization.
  private lastBroadcastTime = new Map<string, number>();
  private readonly THROTTLE_MS = 500;

  constructor(private readonly optimizationService: OptimizationService) {
    this.initializeQueueEvents();
  }

  private initializeQueueEvents() {
    try {
      this.queueEvents = this.createQueueEvents();

      // Listen for progress events
      this.queueEvents.on('progress', ({ jobId, data }) => {
        this.broadcastProgress(jobId, data as OptimizationProgressEventPayload);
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
        void this.broadcastFailure(jobId, failedReason);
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
      const user = await this.getAuthenticatedUserFromSocket(client);
      if (user) {
        this.authenticatedUsers.set(client.id, user);
        await client.join('authenticated-users');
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
    this.clientSubscriptions.delete(client.id);
    this.authenticatedUsers.delete(client.id);
  }

  private createQueueEvents() {
    return new QueueEvents('optimization', {
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD || undefined,
      },
    });
  }

  private async getAuthenticatedUserFromSocket(
    client: Socket,
  ): Promise<AuthenticatedSocketUser | null> {
    const cookieHeader = client.handshake.headers.cookie;
    if (!cookieHeader) {
      return null;
    }

    const headers = new Headers();
    headers.set('cookie', cookieHeader);

    const session = await auth.api.getSession({ headers });
    if (!session?.user) {
      return null;
    }

    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
    };
  }

  private getAuthenticatedUser(client: Socket): AuthenticatedSocketUser | null {
    return this.authenticatedUsers.get(client.id) || null;
  }

  private optimizationRoom(optimizationId: string) {
    return `optimization:${optimizationId}`;
  }

  private buildGatewayError(message: string) {
    return { error: true, message };
  }

  private emitError(client: Socket, event: string, message: string) {
    client.emit(event, this.buildGatewayError(message));
  }

  private emitListUpdated() {
    this.server.emit('optimizations-list-updated');
  }

  private emitStatusChanged(
    optimizationId: string,
    status: 'CANCELLED' | 'COMPLETED' | 'FAILED',
    timestamp = Date.now(),
  ) {
    this.server
      .to(this.optimizationRoom(optimizationId))
      .emit(
        'optimization-status-changed',
        buildOptimizationStatusChangedPayload(
          optimizationId,
          status,
          timestamp,
        ),
      );
  }

  private shouldThrottleBroadcast(
    lastBroadcastAt: number | undefined,
    now: number,
  ) {
    return now - (lastBroadcastAt ?? 0) < this.THROTTLE_MS;
  }

  @SubscribeMessage('subscribe-optimization')
  handleSubscribe(
    @MessageBody() data: { optimizationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const { optimizationId } = data;

    if (!optimizationId) {
      this.emitError(client, 'error', 'optimizationId is required');
      return;
    }

    client.join(this.optimizationRoom(optimizationId));
    this.clientSubscriptions.set(client.id, optimizationId);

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

    if (optimizationId) {
      client.leave(this.optimizationRoom(optimizationId));
    }
    this.clientSubscriptions.delete(client.id);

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
      const result = await this.optimizationService.findAll(
        data as OptimizationFiltersDto,
      );
      client.emit('optimizations-list', result);
    } catch (error) {
      this.emitError(
        client,
        'optimizations-list',
        error instanceof Error
          ? error.message
          : 'Failed to fetch optimizations',
      );
    }
  }

  @SubscribeMessage('get-optimization')
  async handleGetOptimization(
    @MessageBody() data: OptimizationDetailPayload,
    @ConnectedSocket() client: Socket,
  ) {
    try {
      if (!data?.id) {
        this.emitError(client, 'optimization-detail', 'id is required');
        return;
      }
      const result = await this.optimizationService.getResultWithHistory(
        data.id,
      );
      client.emit('optimization-detail', result);
    } catch (error) {
      this.emitError(
        client,
        'optimization-detail',
        error instanceof Error ? error.message : 'Failed to fetch optimization',
      );
    }
  }

  @SubscribeMessage('run-optimization')
  async handleRunOptimization(
    @MessageBody() data: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      this.emitError(
        client,
        'optimization-started',
        'Authentication required to run optimization',
      );
      return;
    }

    try {
      const validated = await validateDto(RunOptimizationDto, data);
      if (!validated.data) {
        this.emitError(
          client,
          'optimization-started',
          validated.error || 'Invalid payload',
        );
        return;
      }

      const result = await this.optimizationService.runOptimization(
        user.id,
        validated.data,
      );
      client.emit('optimization-started', result);

      this.emitListUpdated();
    } catch (error) {
      this.logger.error('run-optimization WS handler failed', error);
      this.emitError(
        client,
        'optimization-started',
        error instanceof Error ? error.message : 'Failed to run optimization',
      );
    }
  }

  @SubscribeMessage('cancel-optimization')
  async handleCancelOptimization(
    @MessageBody() data: CancelOptimizationPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      this.emitError(
        client,
        'optimization-cancelled',
        'Authentication required to cancel optimization',
      );
      return;
    }

    try {
      if (!data?.id) {
        this.emitError(client, 'optimization-cancelled', 'id is required');
        return;
      }
      const result = await this.optimizationService.cancelOptimization(data.id);
      client.emit('optimization-cancelled', result);

      this.emitStatusChanged(data.id, 'CANCELLED');
      this.emitListUpdated();
    } catch (error) {
      this.emitError(
        client,
        'optimization-cancelled',
        error instanceof Error
          ? error.message
          : 'Failed to cancel optimization',
      );
    }
  }

  @SubscribeMessage('delete-optimization')
  async handleDeleteOptimization(
    @MessageBody() data: DeleteOptimizationPayload,
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      this.emitError(
        client,
        'optimization-deleted',
        'Authentication required to delete optimization',
      );
      return;
    }

    try {
      if (!data?.id) {
        this.emitError(client, 'optimization-deleted', 'id is required');
        return;
      }
      await this.optimizationService.remove(data.id);
      client.emit('optimization-deleted', { id: data.id, success: true });

      this.emitListUpdated();
    } catch (error) {
      this.emitError(
        client,
        'optimization-deleted',
        error instanceof Error
          ? error.message
          : 'Failed to delete optimization',
      );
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
    const room = this.optimizationRoom(jobId);

    if (payload.statusPayload) {
      this.server
        .to(room)
        .emit('optimization-status-changed', payload.statusPayload);
      this.emitListUpdated();
      this.lastBroadcastTime.delete(jobId);
      return;
    }

    const lastTime = this.lastBroadcastTime.get(jobId);

    if (this.shouldThrottleBroadcast(lastTime, now)) {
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
    const room = this.optimizationRoom(jobId);
    const payload = buildOptimizationCompletedPayload(
      jobId,
      result,
      Date.now(),
    );

    if (payload.statusPayload.status === 'CANCELLED') {
      this.server
        .to(room)
        .emit('optimization-status-changed', payload.statusPayload);
      this.emitListUpdated();
      this.lastBroadcastTime.delete(jobId);
      return;
    }

    this.server
      .to(room)
      .emit('optimization-completed', payload.completedPayload);

    // Notify status change
    this.server
      .to(room)
      .emit('optimization-status-changed', payload.statusPayload);

    this.emitListUpdated();

    // Cleanup throttle tracking
    this.lastBroadcastTime.delete(jobId);

    this.logger.log(`Optimization ${jobId} completed`);
  }

  /**
   * Broadcast failure to subscribed clients
   */
  private async broadcastFailure(jobId: string, error: string) {
    const room = this.optimizationRoom(jobId);
    const timestamp = Date.now();
    let details:
      | { name?: string; failureCode?: string | null; unplacedCount?: number }
      | undefined;

    try {
      const optimization =
        await this.optimizationService.getResultWithHistory(jobId);
      details = {
        name: optimization.name,
        failureCode: optimization.failureCode,
        unplacedCount: optimization.unplacedCount,
      };
    } catch (lookupError) {
      this.logger.warn(
        `Could not load structured failure details for ${jobId}: ${
          lookupError instanceof Error
            ? lookupError.message
            : String(lookupError)
        }`,
      );
    }

    const payload = buildOptimizationErrorPayload(
      jobId,
      error,
      timestamp,
      details,
    );

    this.server.to(room).emit('optimization-error', payload);
    this.server
      .to('authenticated-users')
      .emit('optimization-notification', payload);

    // Notify status change
    this.server
      .to(room)
      .emit(
        'optimization-status-changed',
        buildOptimizationStatusChangedPayload(jobId, 'FAILED', timestamp),
      );

    this.emitListUpdated();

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
    const room = this.optimizationRoom(optimizationId);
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
  async onModuleDestroy() {
    if (this.queueEvents) {
      await this.queueEvents.close();
    }
  }
}
