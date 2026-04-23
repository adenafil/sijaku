import { io, Socket } from 'socket.io-client';
import type {
  OptimizationCompletionEvent,
  OptimizationProgressView,
  OptimizationResult,
  PaginatedOptimizationResponse,
  RunOptimizationDto,
} from '@/integrations/api/optimization/optimization.types';
import type { SystemMetrics, PerformanceMetrics } from '@/integrations/api/monitor/monitor.types';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3000';
const WS_TIMEOUT = 10_000; // 10s timeout for request-response

type OptimizationCallback = (data: OptimizationProgressView | { type: 'completed' | 'error'; data: OptimizationCompletionEvent | any }) => void;
type SystemMetricsCallback = (data: SystemMetrics) => void;
type PerformanceMetricsCallback = (data: PerformanceMetrics) => void;
type ListUpdateCallback = () => void;
type StatusChangeCallback = (data: { optimizationId: string; status: string; timestamp: number }) => void;

class WSTimeoutError extends Error {
  constructor(event: string) {
    super(`WebSocket request timed out waiting for '${event}' (${WS_TIMEOUT}ms)`);
    this.name = 'WSTimeoutError';
  }
}

class SocketClient {
  private socket: Socket | null = null;
  private optimizationCallbacks: Map<string, OptimizationCallback[]> = new Map();
  private systemMetricsCallbacks: SystemMetricsCallback[] = [];
  private performanceMetricsCallbacks: PerformanceMetricsCallback[] = [];
  private listUpdateCallbacks: ListUpdateCallback[] = [];
  private statusChangeCallbacks: Map<string, StatusChangeCallback[]> = new Map();
  private isConnecting = false;
  private monitorNamespace: Socket | null = null;

  /**
   * Check if the socket is currently connected
   */
  get isConnected() {
    return this.socket?.connected ?? false;
  }

  connect() {
    if (this.socket?.connected || this.isConnecting) return;

    this.isConnecting = true;

    this.socket = io(`${WS_URL}/optimization`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      this.isConnecting = false;
    });

    this.socket.on('optimization-progress', (data: OptimizationProgressView) => {
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb(data));
    });

    this.socket.on('optimization-completed', (data: OptimizationCompletionEvent) => {
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb({ type: 'completed', data }));
    });

    this.socket.on('optimization-error', (data: { optimizationId: string; error: string }) => {
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb({ type: 'error', data }));
    });

    // Listen for global list update signal
    this.socket.on('optimizations-list-updated', () => {
      this.listUpdateCallbacks.forEach((cb) => cb());
    });

    // Listen for per-optimization status changes
    this.socket.on('optimization-status-changed', (data: { optimizationId: string; status: string; timestamp: number }) => {
      // Fire global status change listeners
      const callbacks = this.statusChangeCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb(data));
    });

    this.socket.on('disconnect', () => {
      this.isConnecting = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error.message);
      this.isConnecting = false;
    });

    this.socket.on('reconnect', () => {
      // Re-subscribe to all active optimization rooms
      for (const [, optimizationId] of this.optimizationCallbacks) {
        if (optimizationId.length > 0) {
          // optimizationCallbacks is keyed by optimizationId
          break;
        }
      }
      for (const optimizationId of this.optimizationCallbacks.keys()) {
        this.socket?.emit('subscribe-optimization', { optimizationId });
      }

      // Fire all list update callbacks so list subscribers refetch
      this.listUpdateCallbacks.forEach((cb) => cb());
    });

    this.socket.on('reconnect_failed', () => {
      console.error('[Socket] Failed to reconnect after all attempts');
    });
  }

  // ── Request-Response Utility ──────────────────────────────────────────

  private emitWithResponse<T>(emitEvent: string, responseEvent: string, data?: any): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.socket?.connected) {
        this.connect();
      }

      const timeout = setTimeout(() => {
        this.socket?.off(responseEvent, handler);
        reject(new WSTimeoutError(responseEvent));
      }, WS_TIMEOUT);

      const handler = (response: any) => {
        clearTimeout(timeout);
        this.socket?.off(responseEvent, handler);
        if (response?.error) {
          reject(new Error(response.message || 'WebSocket request failed'));
        } else {
          resolve(response as T);
        }
      };

      this.socket?.on(responseEvent, handler);
      this.socket?.emit(emitEvent, data);
    });
  }

  // ── CRUD Methods (WebSocket-first) ────────────────────────────────────

  getOptimizations(filters?: { page?: number; pageSize?: number }): Promise<PaginatedOptimizationResponse> {
    return this.emitWithResponse<PaginatedOptimizationResponse>('get-optimizations', 'optimizations-list', filters);
  }

  getOptimization(id: string): Promise<OptimizationResult> {
    return this.emitWithResponse<OptimizationResult>('get-optimization', 'optimization-detail', { id });
  }

  runOptimization(data: RunOptimizationDto): Promise<any> {
    return this.emitWithResponse('run-optimization', 'optimization-started', data);
  }

  cancelOptimization(id: string): Promise<any> {
    return this.emitWithResponse('cancel-optimization', 'optimization-cancelled', { id });
  }

  deleteOptimization(id: string): Promise<any> {
    return this.emitWithResponse('delete-optimization', 'optimization-deleted', { id });
  }

  // ── Subscription Methods ──────────────────────────────────────────────

  onListUpdated(callback: ListUpdateCallback): () => void {
    this.listUpdateCallbacks.push(callback);
    return () => {
      const index = this.listUpdateCallbacks.indexOf(callback);
      if (index > -1) this.listUpdateCallbacks.splice(index, 1);
    };
  }

  onOptimizationStatusChanged(id: string, callback: StatusChangeCallback): () => void {
    const callbacks = this.statusChangeCallbacks.get(id) || [];
    callbacks.push(callback);
    this.statusChangeCallbacks.set(id, callbacks);

    return () => {
      const cbs = this.statusChangeCallbacks.get(id) || [];
      const index = cbs.indexOf(callback);
      if (index > -1) cbs.splice(index, 1);
      if (cbs.length === 0) this.statusChangeCallbacks.delete(id);
    };
  }

  // ── Existing Optimization Progress Subscription ───────────────────────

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
        this.optimizationCallbacks.delete(optimizationId);
        this.socket?.emit('unsubscribe-optimization', { optimizationId });
      }
    };
  }

  // ── Monitor Namespace ─────────────────────────────────────────────────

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

  disconnectFromMonitor() {
    this.monitorNamespace?.disconnect();
    this.monitorNamespace = null;
    this.systemMetricsCallbacks = [];
    this.performanceMetricsCallbacks = [];
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.listUpdateCallbacks = [];
    this.statusChangeCallbacks.clear();
    this.disconnectFromMonitor();
    this.isConnecting = false;
  }
}

export const socketClient = new SocketClient();
