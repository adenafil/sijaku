import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { MonitorService } from '../monitor.service';
import { getCorsOrigins } from '../../config/runtime-env';

@WebSocketGateway({
  cors: {
    origin: getCorsOrigins(),
  },
  namespace: '/monitor',
})
export class MonitorGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;

  private readonly logger = new Logger(MonitorGateway.name);
  private connectedClients = new Map<string, Socket>();
  private metricsInterval: NodeJS.Timeout | null = null;

  constructor(private readonly monitorService: MonitorService) {}

  handleConnection(client: Socket) {
    this.logger.log(`Monitor client connected: ${client.id}`);
    this.connectedClients.set(client.id, client);

    // Send immediate initial data
    this.sendSystemMetrics(client);

    // Start broadcasting if this is the first client
    if (this.connectedClients.size === 1) {
      this.startMetricsBroadcast();
    }

    client.emit('connected', {
      clientId: client.id,
      message: 'Connected to monitor gateway',
    });
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Monitor client disconnected: ${client.id}`);
    this.connectedClients.delete(client.id);

    // Stop broadcasting if no clients left
    if (this.connectedClients.size === 0) {
      this.stopMetricsBroadcast();
    }
  }

  @SubscribeMessage('subscribe-metrics')
  handleSubscribeMetrics(@ConnectedSocket() client: Socket) {
    client.join('metrics-room');
    this.logger.log(`Client ${client.id} subscribed to metrics`);
    
    // Send immediate update
    this.sendSystemMetrics(client);
    
    client.emit('metrics-subscribed', {
      message: 'Subscribed to system metrics updates',
    });
  }

  @SubscribeMessage('unsubscribe-metrics')
  handleUnsubscribeMetrics(@ConnectedSocket() client: Socket) {
    client.leave('metrics-room');
    this.logger.log(`Client ${client.id} unsubscribed from metrics`);
    
    client.emit('metrics-unsubscribed', {
      message: 'Unsubscribed from system metrics updates',
    });
  }

  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket) {
    client.emit('pong', { timestamp: Date.now() });
  }

  /**
   * Send system metrics to a specific client
   */
  private async sendSystemMetrics(client: Socket) {
    try {
      const metrics = await this.monitorService.getSystemMetrics();
      client.emit('system-metrics', metrics);
    } catch (error) {
      this.logger.error('Failed to send system metrics:', error);
    }
  }

  /**
   * Start broadcasting metrics to all connected clients
   */
  private startMetricsBroadcast() {
    // Broadcast system metrics every 2 seconds
    this.metricsInterval = setInterval(async () => {
      try {
        const metrics = await this.monitorService.getSystemMetrics();
        this.server.to('metrics-room').emit('system-metrics', metrics);
      } catch (error) {
        this.logger.error('Failed to broadcast system metrics:', error);
      }
    }, 2000);

    this.logger.log('Started metrics broadcast');
  }

  /**
   * Stop broadcasting metrics
   */
  private stopMetricsBroadcast() {
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }
    this.logger.log('Stopped metrics broadcast');
  }

  /**
   * Cleanup on module destroy
   */
  onModuleDestroy() {
    this.stopMetricsBroadcast();
  }
}
