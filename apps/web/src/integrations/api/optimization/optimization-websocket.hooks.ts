import { useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socketClient } from '@/integrations/websocket/socket-client';
import type { OptimizationProgress, RunOptimizationDto } from './optimization.types';

const OPTIMIZATION_KEY = 'optimization';

/**
 * Hook for the paginated optimizations list — WebSocket-first, no polling.
 * Falls back to REST on WS failure.
 */
export function useOptimizationsWS(filters?: { page?: number; pageSize?: number }) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [OPTIMIZATION_KEY, 'list', filters],
    queryFn: async () => {
      try {
        return await socketClient.getOptimizations(filters);
      } catch {
        // Fallback to REST on WS failure
        const { getOptimizations } = await import('./optimization.api');
        return getOptimizations({ data: { filters } });
      }
    },
    staleTime: 30_000,
    refetchInterval: false,
  });

  // Subscribe to list-updated broadcasts so we auto-refetch
  useEffect(() => {
    if (!socketClient.isConnected) {
      socketClient.connect();
    }

    const unsubscribe = socketClient.onListUpdated(() => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY, 'list'] });
    });

    return unsubscribe;
  }, [queryClient]);

  return query;
}

/**
 * Hook for a single optimization detail — WebSocket-first, no polling.
 * Subscribes to status-changed events for real-time updates.
 * Falls back to REST on WS failure.
 */
export function useOptimizationWS(id: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [OPTIMIZATION_KEY, id],
    queryFn: async () => {
      try {
        return await socketClient.getOptimization(id);
      } catch {
        // Fallback to REST
        const { getOptimizationById } = await import('./optimization.api');
        return getOptimizationById({ data: { id } });
      }
    },
    enabled: !!id,
    staleTime: Infinity,
    refetchInterval: false,
  });

  // Subscribe to status changes for this optimization
  useEffect(() => {
    if (!id) return;

    const unsubscribe = socketClient.onOptimizationStatusChanged(id, () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY, id] });
    });

    return unsubscribe;
  }, [id, queryClient]);

  return query;
}

/**
 * Hook for real-time optimization progress using WebSocket.
 * Unchanged from existing implementation — already fully WS.
 */
export function useOptimizationProgressWS(optimizationId: string, enabled: boolean = true) {
  const queryClient = useQueryClient();
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const lastProgressRef = useRef<OptimizationProgress | null>(null);

  const query = useQuery<OptimizationProgress>({
    queryKey: [OPTIMIZATION_KEY, 'progress', optimizationId],
    queryFn: async () => {
      if (lastProgressRef.current) {
        return lastProgressRef.current;
      }
      throw new Error('No progress data available');
    },
    enabled: enabled && !!optimizationId,
    refetchInterval: false,
    retry: false,
    staleTime: Infinity,
  });

  useEffect(() => {
    if (!optimizationId || !enabled) return;

    const unsubscribe = socketClient.subscribeToOptimization(
      optimizationId,
      (data) => {
        if ('type' in data) {
          if (data.type === 'completed') {
            console.log("data wss");
            console.log(data);
            
            
            queryClient.setQueryData(
              [OPTIMIZATION_KEY, 'progress', optimizationId],
              (prev: OptimizationProgress | undefined) => ({
                ...prev,
                optimizationId,
                progress: 1,
                iteration: data.data.totalIterations ?? prev?.iteration ?? 0,
                currentCost: data.data.finalCost ?? prev?.currentCost ?? 0,
                bestCost: data.data.finalCost ?? prev?.bestCost ?? 0,
                timestamp: Date.now(),
              } as OptimizationProgress)
            );
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, optimizationId]
            });
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, 'list']
            });
          } else if (data.type === 'error') {
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, optimizationId]
            });
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, 'list']
            });
          }
        } else {
          lastProgressRef.current = data;
          queryClient.setQueryData(
            [OPTIMIZATION_KEY, 'progress', optimizationId],
            data
          );
        }
      }
    );

    unsubscribeRef.current = unsubscribe;

    return () => {
      unsubscribe();
      unsubscribeRef.current = null;
    };
  }, [optimizationId, enabled, queryClient]);

  return {
    ...query,
    isConnected: socketClient.isConnected,
  };
}

/**
 * Hook to manage WebSocket connection lifecycle for optimization page.
 * Unchanged — already fully WS.
 */
export function useOptimizationWebSocket() {
  const connectRef = useRef(false);

  useEffect(() => {
    if (!connectRef.current) {
      socketClient.connect();
      connectRef.current = true;
    }

    return () => {
      // Don't disconnect on unmount - keep connection alive for other components
    };
  }, []);

  return {
    connect: useCallback(() => socketClient.connect(), []),
    disconnect: useCallback(() => socketClient.disconnect(), []),
    isConnected: socketClient.isConnected,
  };
}

/**
 * Hook for run/cancel optimization — WebSocket-first.
 * Falls back to REST on WS failure.
 */
export function useRunOptimizationWS() {
  const queryClient = useQueryClient();

  return {
    runOptimization: useCallback(async (config: RunOptimizationDto) => {
      if (!socketClient.isConnected) {
        socketClient.connect();
      }

      try {
        const result = await socketClient.runOptimization(config);

        queryClient.invalidateQueries({
          queryKey: [OPTIMIZATION_KEY, 'list']
        });

        return result;
      } catch {
        // Fallback to REST
        const { runOptimization } = await import('./optimization.api');
        const result = await runOptimization({ data: { data: config } });
        queryClient.invalidateQueries({
          queryKey: [OPTIMIZATION_KEY, 'list']
        });
        return result;
      }
    }, [queryClient]),

    cancelOptimization: useCallback(async (optimizationId: string) => {
      try {
        await socketClient.cancelOptimization(optimizationId);
      } catch {
        // Fallback to REST
        const { cancelOptimization } = await import('./optimization.api');
        await cancelOptimization({ data: { id: optimizationId } });
      } finally {
        // Always invalidate queries, even if cancel threw —
        // the DB status may have been updated before the error
        queryClient.invalidateQueries({
          queryKey: [OPTIMIZATION_KEY, optimizationId]
        });
        queryClient.invalidateQueries({
          queryKey: [OPTIMIZATION_KEY, 'list']
        });
      }
    }, [queryClient]),
  };
}

/**
 * Hook for deleting an optimization — WebSocket-first.
 * Falls back to REST on WS failure.
 */
export function useDeleteOptimizationWS() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      try {
        return await socketClient.deleteOptimization(id);
      } catch {
        // Fallback to REST
        const { deleteOptimization } = await import('./optimization.api');
        return deleteOptimization({ data: { id } });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [OPTIMIZATION_KEY, 'list'] });
    },
  });
}
