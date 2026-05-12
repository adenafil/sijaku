import { useEffect, useState } from 'react';
import { socketClient } from '@/integrations/websocket/socket-client';
import type { SystemMetrics } from '@/integrations/api/monitor/monitor.types';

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
