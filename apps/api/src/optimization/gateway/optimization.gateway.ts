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
  
  // Throttling: track last broadcast time per optimization
  // Match worker logInterval (500ms) for real-time updates
  private lastBroadcastTime = new Map<string, number>();
  private readonly THROTTLE_MS = 500; // Match worker logInterval for real-time updates

  constructor() {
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

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    this.connectedClients.set(client.id, client);

    // Send connection acknowledgment
    client.emit('connected', {
      clientId: client.id,
      message: 'Connected to optimization gateway',
    });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    this.connectedClients.delete(client.id);
    this.clientSubscriptions.delete(client.id);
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

  /**
   * Broadcast progress update to subscribed clients with throttling
   * Max 1 message per second per optimization to prevent overwhelming clients
   */
  private broadcastProgress(jobId: string, data: any) {
    const now = Date.now();
    const lastTime = this.lastBroadcastTime.get(jobId) || 0;
    
    // Check if we should throttle
    if (now - lastTime < this.THROTTLE_MS) {
      // Skip this update - too soon since last broadcast
      return;
    }
    
    // Update last broadcast time
    this.lastBroadcastTime.set(jobId, now);
    
    const room = `optimization:${jobId}`;

    this.server.to(room).emit('optimization-progress', {
      optimizationId: jobId,
      iteration: data.iteration,
      currentCost: data.cost,
      bestCost: data.bestCost ?? data.cost,
      temperature: data.temperature,
      hardViolations: data.hardViolations,
      softViolations: data.softViolations,
      tabuHits: data.tabuHits ?? 0,
      progress: data.progress,
      timestamp: now,
      // TAMBAH: Data untuk Stats Cards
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

    this.server.to(room).emit('optimization-completed', {
      optimizationId: jobId,
      result,
      timestamp: Date.now(),
    });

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
