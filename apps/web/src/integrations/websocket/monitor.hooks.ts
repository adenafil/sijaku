import { useEffect, useState, useCallback } from 'react';
import { socketClient } from '@/integrations/websocket/socket-client';
import type { SystemMetrics, PerformanceMetrics } from '@/integrations/api/monitor/monitor.types';

export function useWebSocketSystemMetrics() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const handleMetrics = (data: SystemMetrics) => {
      setMetrics(data);
      setIsConnected(true);
    };

    const unsubscribe = socketClient.subscribeToSystemMetrics(handleMetrics);

    return () => {
      unsubscribe();
    };
  }, []);

  return { metrics, isConnected };
}

export function useWebSocketPerformanceMetrics() {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const handleMetrics = (data: PerformanceMetrics) => {
      setMetrics(data);
      setIsConnected(true);
    };

    const unsubscribe = socketClient.subscribeToPerformanceMetrics(handleMetrics);

    return () => {
      unsubscribe();
    };
  }, []);

  return { metrics, isConnected };
}
