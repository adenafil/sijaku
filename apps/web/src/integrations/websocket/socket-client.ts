import { io, Socket } from 'socket.io-client';
import type { OptimizationProgress } from '@/integrations/api/optimization/optimization.types';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

type OptimizationCallback = (data: OptimizationProgress | { type: 'completed' | 'error'; data: any }) => void;

class SocketClient {
  private socket: Socket | null = null;
  private optimizationCallbacks: Map<string, OptimizationCallback[]> = new Map();
  private isConnecting = false;

  connect() {
    if (this.socket?.connected || this.isConnecting) return;

    this.isConnecting = true;
    this.socket = io(WS_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.isConnecting = false;
    });

    this.socket.on('optimization-progress', (data: OptimizationProgress) => {
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb(data));
    });

    this.socket.on('optimization-completed', (data: { optimizationId: string; finalCost: number; duration: number; totalIterations: number }) => {
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb({ type: 'completed', data }));
    });

    this.socket.on('optimization-error', (data: { optimizationId: string; error: string }) => {
      const callbacks = this.optimizationCallbacks.get(data.optimizationId);
      callbacks?.forEach((cb) => cb({ type: 'error', data }));
    });

    this.socket.on('queue-status', (data) => {
      console.log('Queue status:', data);
    });

    this.socket.on('disconnect', () => {
      console.log('WebSocket disconnected');
      this.isConnecting = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.isConnecting = false;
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

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.isConnecting = false;
  }
}

export const socketClient = new SocketClient();
