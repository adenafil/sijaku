import { io, Socket } from 'socket.io-client';
import type { OptimizationProgress } from '@/integrations/api/optimization/optimization.types';
import type { SystemMetrics, PerformanceMetrics } from '@/integrations/api/monitor/monitor.types';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

type OptimizationCallback = (data: OptimizationProgress | { type: 'completed' | 'error'; data: any }) => void;
type SystemMetricsCallback = (data: SystemMetrics) => void;
type PerformanceMetricsCallback = (data: PerformanceMetrics) => void;

class SocketClient {
  private socket: Socket | null = null;
  private optimizationCallbacks: Map<string, OptimizationCallback[]> = new Map();
  private systemMetricsCallbacks: SystemMetricsCallback[] = [];
  private performanceMetricsCallbacks: PerformanceMetricsCallback[] = [];
  private isConnecting = false;
  private monitorNamespace: Socket | null = null;

  connect() {
    if (this.socket?.connected || this.isConnecting) return;

    this.isConnecting = true;
    console.log('[Socket] Connecting to WebSocket...');
    
    this.socket = io(`${WS_URL}/optimization`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      console.log('[Socket] Connected successfully:', this.socket?.id);
      this.isConnecting = false;
    });

    this.socket.on('optimization-progress', (data: OptimizationProgress) => {
      console.log('[Socket] Progress received:', data.optimizationId, 'iteration:', data.iteration);
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      if (!callbacks) {
        console.warn('[Socket] No callbacks registered for:', data.optimizationId);
      }
      callbacks?.forEach((cb) => cb(data));
    });

    this.socket.on('optimization-completed', (data: { optimizationId: string; finalCost: number; duration: number; totalIterations: number }) => {
      console.log('[Socket] Completed received:', data.optimizationId);
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb({ type: 'completed', data }));
    });

    this.socket.on('optimization-error', (data: { optimizationId: string; error: string }) => {
      console.log('[Socket] Error received:', data.optimizationId, data.error);
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb({ type: 'error', data }));
    });

    this.socket.on('queue-status', (data) => {
      console.log('[Socket] Queue status:', data);
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
      this.isConnecting = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error.message);
      this.isConnecting = false;
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('[Socket] Reconnected after', attemptNumber, 'attempts');
    });

    this.socket.on('reconnect_failed', () => {
      console.error('[Socket] Failed to reconnect after all attempts');
    });
  }

  subscribeToOptimization(
    optimizationId: string,
    callback: OptimizationCallback
  ): () => void {
    if (!this.socket) this.connect();

    const callbacks = this.optimizationCallbacks.get(optimizationId) || [];
    callbacks.push(callback);
    this.optimizationCallbacks.set(optimizationId, callbacks);

    this.socket?.emit('subscribe-optimization', { optimizationId });

    return () => {
      const cbs = this.optimizationCallbacks.get(optimizationId) || [];
      const index = cbs.indexOf(callback);
      if (index > -1) cbs.splice(index, 1);
      if (cbs.length === 0) {
        this.socket?.emit('unsubscribe-optimization', { optimizationId });
      }
    };
  }

  runOptimization(config: unknown) {
    this.socket?.emit('run-optimization', { config });
  }

  cancelOptimization(optimizationId: string) {
    this.socket?.emit('cancel-optimization', { optimizationId });
  }

  /**
   * Connect to monitor namespace for real-time metrics
   */
  connectToMonitor() {
    if (this.monitorNamespace?.connected) return;

    this.monitorNamespace = io(`${WS_URL}/monitor`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    this.monitorNamespace.on('connect', () => {
      console.log('Monitor WebSocket connected');
    });

    this.monitorNamespace.on('system-metrics', (data: SystemMetrics) => {
      this.systemMetricsCallbacks.forEach((cb) => cb(data));
    });

    this.monitorNamespace.on('performance-metrics', (data: PerformanceMetrics) => {
      this.performanceMetricsCallbacks.forEach((cb) => cb(data));
    });

    this.monitorNamespace.on('disconnect', () => {
      console.log('Monitor WebSocket disconnected');
    });

    this.monitorNamespace.on('connect_error', (error) => {
      console.error('Monitor WebSocket connection error:', error);
    });
  }

  /**
   * Subscribe to system metrics updates
   */
  subscribeToSystemMetrics(callback: SystemMetricsCallback): () => void {
    if (!this.monitorNamespace) {
      this.connectToMonitor();
    }

    this.systemMetricsCallbacks.push(callback);
    this.monitorNamespace?.emit('subscribe-metrics');

    return () => {
      const index = this.systemMetricsCallbacks.indexOf(callback);
      if (index > -1) {
        this.systemMetricsCallbacks.splice(index, 1);
      }
      if (this.systemMetricsCallbacks.length === 0) {
        this.monitorNamespace?.emit('unsubscribe-metrics');
      }
    };
  }

  /**
   * Subscribe to performance metrics updates
   */
  subscribeToPerformanceMetrics(callback: PerformanceMetricsCallback): () => void {
    if (!this.monitorNamespace) {
      this.connectToMonitor();
    }

    this.performanceMetricsCallbacks.push(callback);
    this.monitorNamespace?.emit('subscribe-performance');

    return () => {
      const index = this.performanceMetricsCallbacks.indexOf(callback);
      if (index > -1) {
        this.performanceMetricsCallbacks.splice(index, 1);
      }
      if (this.performanceMetricsCallbacks.length === 0) {
        this.monitorNamespace?.emit('unsubscribe-performance');
      }
    };
  }

  /**
   * Disconnect from monitor namespace
   */
  disconnectFromMonitor() {
    this.monitorNamespace?.disconnect();
    this.monitorNamespace = null;
    this.systemMetricsCallbacks = [];
    this.performanceMetricsCallbacks = [];
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.disconnectFromMonitor();
    this.isConnecting = false;
  }
}

export const socketClient = new SocketClient();
