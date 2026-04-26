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
import { OptimizationFiltersDto, RunOptimizationDto } from '../dto/optimization.dto';
import { auth } from '../../auth/auth';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';

interface AuthenticatedUser {
  id: string;
  email?: string;
  name?: string;
}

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
  private authenticatedUsers = new Map<string, AuthenticatedUser>(); // clientId -> user

  // Throttling: track last broadcast time per optimization
  // Match worker logInterval (500ms) for real-time updates
  private lastBroadcastTime = new Map<string, number>();
  private readonly THROTTLE_MS = 500; // Match worker logInterval for real-time updates

  constructor(private readonly optimizationService: OptimizationService) {
    this.initializeQueueEvents();
  }

  private initializeQueueEvents() {
    try {
      this.queueEvents = new QueueEvents('optimization', {
        connection: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379', 10),
        },
      });

      // Listen for progress events
      this.queueEvents.on('progress', ({ jobId, data }) => {
        this.broadcastProgress(jobId, data);
      });

      // Listen for completed events
      this.queueEvents.on('completed', ({ jobId, returnvalue }) => {
        this.broadcastCompletion(jobId, returnvalue);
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

    // Authenticate via cookies from handshake
    try {
      const cookieHeader = client.handshake.headers.cookie;
      if (cookieHeader) {
        const headers = new Headers();
        headers.set('cookie', cookieHeader);

        const session = await auth.api.getSession({ headers });
        if (session?.user) {
          this.authenticatedUsers.set(client.id, {
            id: session.user.id,
            email: session.user.email,
            name: session.user.name,
          });
          this.logger.log(`Client ${client.id} authenticated as ${session.user.email}`);
        }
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

  private getAuthenticatedUser(client: Socket): AuthenticatedUser | null {
    return this.authenticatedUsers.get(client.id) || null;
  }

  private async validateDto<T extends object>(
    dtoClass: new () => T,
    payload: unknown,
  ): Promise<{ data?: T; error?: string }> {
    const dto = plainToInstance(dtoClass, payload);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    });

    if (errors.length > 0) {
      return { error: this.formatValidationErrors(errors) };
    }

    return { data: dto };
  }

  private formatValidationErrors(errors: ValidationError[]): string {
    const messages: string[] = [];

    const collect = (error: ValidationError, parentPath?: string) => {
      const currentPath = parentPath
        ? `${parentPath}.${error.property}`
        : error.property;

      if (error.constraints) {
        messages.push(...Object.values(error.constraints).map((msg) => `${currentPath}: ${msg}`));
      }

      if (error.children?.length) {
        error.children.forEach((child) => collect(child, currentPath));
      }
    };

    errors.forEach((error) => collect(error));
    return messages.length > 0 ? messages.join('; ') : 'Invalid payload';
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

    // Join room for this optimization
    client.join(`optimization:${optimizationId}`);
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
      client.leave(`optimization:${optimizationId}`);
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
    @MessageBody() data: Record<string, any>,
    @ConnectedSocket() client: Socket,
  ) {
    try {
      const result = await this.optimizationService.findAll(data as OptimizationFiltersDto);
      client.emit('optimizations-list', result);
    } catch (error) {
      client.emit('optimizations-list', {
        error: true,
        message: error instanceof Error ? error.message : 'Failed to fetch optimizations',
      });
    }
  }

  @SubscribeMessage('get-optimization')
  async handleGetOptimization(
    @MessageBody() data: { id: string },
    @ConnectedSocket() client: Socket,
  ) {
    try {
      if (!data?.id) {
        client.emit('optimization-detail', { error: true, message: 'id is required' });
        return;
      }
      const result = await this.optimizationService.getResultWithHistory(data.id);
      client.emit('optimization-detail', result);
    } catch (error) {
      client.emit('optimization-detail', {
        error: true,
        message: error instanceof Error ? error.message : 'Failed to fetch optimization',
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
        error: true,
        message: 'Authentication required to run optimization',
      });
      return;
    }

    try {
      const validated = await this.validateDto(RunOptimizationDto, data);
      if (!validated.data) {
        client.emit('optimization-started', {
          error: true,
          message: validated.error || 'Invalid payload',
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
        error: true,
        message: error instanceof Error ? error.message : 'Failed to run optimization',
      });
    }
  }

  @SubscribeMessage('cancel-optimization')
  async handleCancelOptimization(
    @MessageBody() data: { id: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      client.emit('optimization-cancelled', {
        error: true,
        message: 'Authentication required to cancel optimization',
      });
      return;
    }

    try {
      if (!data?.id) {
        client.emit('optimization-cancelled', { error: true, message: 'id is required' });
        return;
      }
      const result = await this.optimizationService.cancelOptimization(data.id);
      client.emit('optimization-cancelled', result);

      // Notify the optimization room about status change
      this.server.to(`optimization:${data.id}`).emit('optimization-status-changed', {
        optimizationId: data.id,
        status: 'CANCELLED',
        timestamp: Date.now(),
      });

      // Broadcast to all clients that the list has changed
      this.server.emit('optimizations-list-updated');
    } catch (error) {
      client.emit('optimization-cancelled', {
        error: true,
        message: error instanceof Error ? error.message : 'Failed to cancel optimization',
      });
    }
  }

  @SubscribeMessage('delete-optimization')
  async handleDeleteOptimization(
    @MessageBody() data: { id: string },
    @ConnectedSocket() client: Socket,
  ) {
    const user = this.getAuthenticatedUser(client);
    if (!user) {
      client.emit('optimization-deleted', {
        error: true,
        message: 'Authentication required to delete optimization',
      });
      return;
    }

    try {
      if (!data?.id) {
        client.emit('optimization-deleted', { error: true, message: 'id is required' });
        return;
      }
      await this.optimizationService.remove(data.id);
      client.emit('optimization-deleted', { id: data.id, success: true });

      // Broadcast to all clients that the list has changed
      this.server.emit('optimizations-list-updated');
    } catch (error) {
      client.emit('optimization-deleted', {
        error: true,
        message: error instanceof Error ? error.message : 'Failed to delete optimization',
      });
    }
  }

  // ── Existing Broadcast Methods ───────────────────────────────────────

  /**
   * Broadcast progress update to subscribed clients with throttling
   */
  private broadcastProgress(jobId: string, data: any) {
    if (data?.status === 'CANCELLED' || data?.cancelled === true) {
      const room = `optimization:${jobId}`;
      this.server.to(room).emit('optimization-status-changed', {
        optimizationId: jobId,
        status: 'CANCELLED',
        timestamp: Date.now(),
      });
      this.server.emit('optimizations-list-updated');
      this.lastBroadcastTime.delete(jobId);
      return;
    }

    const now = Date.now();
    const lastTime = this.lastBroadcastTime.get(jobId) || 0;

    // Check if we should throttle
    if (now - lastTime < this.THROTTLE_MS) {
      return;
    }

    this.lastBroadcastTime.set(jobId, now);

    const room = `optimization:${jobId}`;

    this.server.to(room).emit('optimization-progress', {
      optimizationId: jobId,
      iteration: data.iteration,
      currentCost: data.currentCost,
      bestCost: data.bestCost ?? data.currentCost,
      temperature: data.temperature,
      hardViolations: data.hardViolations,
      softViolations: data.softViolations,
      tabuHits: data.tabuHits ?? 0,
      tabuSize: data.tabuSize ?? 0,
      progress: data.progress,
      initialCost: data.initialCost ?? 0,
      improvement: data.improvement ?? 0,
      timestamp: now,
      acceptedMoves: data.acceptedMoves ?? 0,
      rejectedMoves: data.rejectedMoves ?? 0,
      totalReheats: data.totalReheats ?? 0,
      convergenceIteration: data.convergenceIteration ?? 0,
      stagnationCount: data.stagnationCount ?? 0,
      phase: data.phase ?? 'unknown',
    });

    this.logger.debug(`Progress broadcast for job ${jobId}:`, data);
  }

  /**
   * Broadcast completion to subscribed clients
   */
  private broadcastCompletion(jobId: string, result: any) {
    const room = `optimization:${jobId}`;

    if (result?.cancelled === true) {
      this.server.to(room).emit('optimization-status-changed', {
        optimizationId: jobId,
        status: 'CANCELLED',
        timestamp: Date.now(),
      });

      this.server.emit('optimizations-list-updated');
      this.lastBroadcastTime.delete(jobId);
      return;
    }

    const totalIterations =
      typeof result?.iterations === 'number' ? result.iterations : null;
    const configuredMaxIterations =
      typeof result?.maxIterations === 'number' ? result.maxIterations : null;
    const completedEarly =
      totalIterations !== null && configuredMaxIterations !== null
        ? totalIterations < configuredMaxIterations
        : null;

    this.server.to(room).emit('optimization-completed', {
      optimizationId: jobId,
      finalCost: result?.fitness,
      totalIterations,
      configuredMaxIterations,
      completedEarly,
      duration: result?.executionTime,
      timestamp: Date.now(),
    });

    // Notify status change
    this.server.to(room).emit('optimization-status-changed', {
      optimizationId: jobId,
      status: 'COMPLETED',
      timestamp: Date.now(),
    });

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
    const room = `optimization:${jobId}`;

    this.server.to(room).emit('optimization-error', {
      optimizationId: jobId,
      error,
      timestamp: Date.now(),
    });

    // Notify status change
    this.server.to(room).emit('optimization-status-changed', {
      optimizationId: jobId,
      status: 'FAILED',
      timestamp: Date.now(),
    });

    // Broadcast list update signal
    this.server.emit('optimizations-list-updated');

    // Cleanup throttle tracking
    this.lastBroadcastTime.delete(jobId);

    this.logger.error(`Optimization ${jobId} failed:`, error);
  }

  /**
   * Public method to emit events (for use by other services)
   */
  emitToOptimization(optimizationId: string, event: string, data: any) {
    const room = `optimization:${optimizationId}`;
    this.server.to(room).emit(event, {
      optimizationId,
      ...data,
      timestamp: Date.now(),
    });
  }

  /**
   * Broadcast to all connected clients
   */
  broadcastToAll(event: string, data: any) {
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
