import { useEffect, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socketClient } from '@/integrations/websocket/socket-client';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import type {
  OptimizationProgressView,
  RunOptimizationDto,
} from './optimization.types';
import { buildCompletedOptimizationProgressView } from './optimization-websocket.progress';
import { toast } from 'sonner';

const OPTIMIZATION_KEY = 'optimization';

/**
 * Hook for the paginated optimizations list — WebSocket-first, no polling.
 * Falls back to REST on WS failure.
 */
export function useOptimizationsWS(filters?: {
  page?: number;
  pageSize?: number;
}) {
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
export function useOptimizationProgressWS(
  optimizationId: string,
  enabled: boolean = true,
) {
  const queryClient = useQueryClient();
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const lastProgressRef = useRef<OptimizationProgressView | null>(null);

  const query = useQuery<OptimizationProgressView>({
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
            queryClient.setQueryData<OptimizationProgressView>(
              [OPTIMIZATION_KEY, 'progress', optimizationId],
              (prev) => {
                const nextData = buildCompletedOptimizationProgressView(
                  optimizationId,
                  data.data,
                  prev,
                );
                lastProgressRef.current = nextData;
                return nextData;
              },
            );
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, optimizationId],
            });
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, 'list'],
            });
            void invalidateMany(queryClient, [
              DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
              DASHBOARD_STATS_QUERY_KEY,
            ]);
          } else if (data.type === 'error') {
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, optimizationId],
            });
            queryClient.invalidateQueries({
              queryKey: [OPTIMIZATION_KEY, 'list'],
            });
            void invalidateMany(queryClient, [
              DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
              DASHBOARD_STATS_QUERY_KEY,
            ]);
          }
        } else {
          lastProgressRef.current = data;
          queryClient.setQueryData(
            [OPTIMIZATION_KEY, 'progress', optimizationId],
            data,
          );
        }
      },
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

export function useOptimizationNotifications() {
  const queryClient = useQueryClient();
  const shownNotificationsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    socketClient.connect();

    return socketClient.onOptimizationNotification((event) => {
      const notificationKey = `${event.optimizationId}:${event.timestamp}`;
      if (shownNotificationsRef.current.has(notificationKey)) return;
      shownNotificationsRef.current.add(notificationKey);

      const isInitialPlacementFailure =
        event.failureCode === 'INITIAL_SOLUTION_INFEASIBLE';
      const unplacedCount = event.unplacedCount ?? 0;

      toast.error(
        isInitialPlacementFailure
          ? `${event.name ?? 'Optimasi'} gagal: ${unplacedCount} kelas tidak dapat ditempatkan.`
          : `${event.name ?? 'Optimasi'} gagal.`,
        {
          description: isInitialPlacementFailure
            ? 'Buka detail optimasi untuk melihat kelas dan penyebabnya.'
            : event.error,
          duration: 10_000,
        },
      );

      void invalidateMany(queryClient, [
        [OPTIMIZATION_KEY, event.optimizationId],
        [OPTIMIZATION_KEY, 'list'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    });
  }, [queryClient]);
}

/**
 * Hook for run/cancel optimization — WebSocket-first.
 * Falls back to REST on WS failure.
 */
export function useRunOptimizationWS() {
  const queryClient = useQueryClient();

  return {
    runOptimization: useCallback(
      async (config: RunOptimizationDto) => {
        if (!socketClient.isConnected) {
          socketClient.connect();
        }

        try {
          const result = await socketClient.runOptimization(config);

          await invalidateMany(queryClient, [
            [OPTIMIZATION_KEY, 'list'],
            DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
            DASHBOARD_STATS_QUERY_KEY,
          ]);

          return result;
        } catch {
          // Fallback to REST
          const { runOptimization } = await import('./optimization.api');
          const result = await runOptimization({ data: { data: config } });
          await invalidateMany(queryClient, [
            [OPTIMIZATION_KEY, 'list'],
            DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
            DASHBOARD_STATS_QUERY_KEY,
          ]);
          return result;
        }
      },
      [queryClient],
    ),

    cancelOptimization: useCallback(
      async (optimizationId: string) => {
        try {
          await socketClient.cancelOptimization(optimizationId);
        } catch {
          // Fallback to REST
          const { cancelOptimization } = await import('./optimization.api');
          await cancelOptimization({ data: { id: optimizationId } });
        } finally {
          // Always invalidate queries, even if cancel threw —
          // the DB status may have been updated before the error
          await invalidateMany(queryClient, [
            [OPTIMIZATION_KEY, optimizationId],
            [OPTIMIZATION_KEY, 'list'],
            DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
            DASHBOARD_STATS_QUERY_KEY,
          ]);
        }
      },
      [queryClient],
    ),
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
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [OPTIMIZATION_KEY, 'list'],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}
