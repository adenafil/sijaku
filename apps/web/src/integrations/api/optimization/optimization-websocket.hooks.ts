import { useEffect, useCallback, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { socketClient } from '@/integrations/websocket/socket-client';
import type { OptimizationProgress } from './optimization.types';
import { OptimizationStatus } from './optimization.types';

const OPTIMIZATION_KEY = 'optimization';

/**
 * Hook for real-time optimization progress using WebSocket
 * Replaces HTTP polling with efficient WebSocket subscriptions
 */
export function useOptimizationProgressWS(optimizationId: string, enabled: boolean = true) {
  const queryClient = useQueryClient();
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const lastProgressRef = useRef<OptimizationProgress | null>(null);

  // Initialize with existing HTTP endpoint but disable polling
  const query = useQuery<OptimizationProgress>({
    queryKey: [OPTIMIZATION_KEY, 'progress', optimizationId],
    queryFn: async () => {
      // Return cached progress if available, otherwise fetch once
      if (lastProgressRef.current) {
        return lastProgressRef.current;
      }
      // If no cached data, we'll rely on WebSocket updates
      throw new Error('No progress data available');
    },
    enabled: enabled && !!optimizationId,
    // Disable polling - we'll use WebSocket updates
    refetchInterval: false,
    // Don't retry on error - WebSocket will provide updates
    retry: false,
    // Use stale data while reconnecting
    staleTime: Infinity,
  });

  // WebSocket subscription effect
  useEffect(() => {
    if (!optimizationId || !enabled) return;

    console.log('[WS Hook] Subscribing to optimization:', optimizationId);
    
    const unsubscribe = socketClient.subscribeToOptimization(
      optimizationId,
      (data) => {
        if ('type' in data) {
          // Handle completion/error events
          if (data.type === 'completed') {
            console.log('[WS Hook] Optimization completed:', optimizationId);
            // Update the progress to 100% and mark as completed
            queryClient.setQueryData(
              [OPTIMIZATION_KEY, 'progress', optimizationId],
              (prev: OptimizationProgress | undefined) => ({
                ...prev,
                optimizationId,
                progress: 1,
                iteration: data.data.totalIterations,
                currentCost: data.data.finalCost,
                bestCost: data.data.finalCost,
                // Update timestamp
                timestamp: Date.now(),
              } as OptimizationProgress)
            );
            
            // Also invalidate the main optimization query to update status
            queryClient.invalidateQueries({ 
              queryKey: [OPTIMIZATION_KEY, optimizationId] 
            });
            queryClient.invalidateQueries({ 
              queryKey: [OPTIMIZATION_KEY, 'list'] 
            });
          } else if (data.type === 'error') {
            console.log('[WS Hook] Optimization error:', optimizationId, data.data.error);
            // Invalidate queries to fetch latest status
            queryClient.invalidateQueries({ 
              queryKey: [OPTIMIZATION_KEY, optimizationId] 
            });
            queryClient.invalidateQueries({ 
              queryKey: [OPTIMIZATION_KEY, 'list'] 
            });
          }
        } else {
          // Handle progress updates
          console.log('[WS Hook] Progress update:', optimizationId, 'iteration:', data.iteration);
          lastProgressRef.current = data;
          
          // Update the query cache with new progress data
          queryClient.setQueryData(
            [OPTIMIZATION_KEY, 'progress', optimizationId],
            data
          );
        }
      }
    );

    unsubscribeRef.current = unsubscribe;

    return () => {
      console.log('[WS Hook] Unsubscribing from optimization:', optimizationId);
      unsubscribe();
      unsubscribeRef.current = null;
    };
  }, [optimizationId, enabled, queryClient]);

  return {
    ...query,
    // Add WebSocket connection status
    isConnected: socketClient.isConnected,
  };
}

/**
 * Hook to manage WebSocket connection lifecycle for optimization page
 */
export function useOptimizationWebSocket() {
  const connectRef = useRef(false);

  useEffect(() => {
    if (!connectRef.current) {
      console.log('[WS Hook] Connecting to optimization WebSocket...');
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
 * Hook to run optimization with WebSocket integration
 * Uses HTTP POST to start optimization, WebSocket only for receiving updates
 */
export function useRunOptimizationWS() {
  const queryClient = useQueryClient();

  return {
    runOptimization: useCallback(async (config: any) => {
      console.log('[WS Hook] Running optimization with config:', config);
      
      // Connect to WebSocket first to receive real-time updates
      if (!socketClient.isConnected) {
        socketClient.connect();
      }

      // Use HTTP API to actually create and start the optimization
      // WebSocket is only for receiving progress updates, not for starting
      const { runOptimization } = await import('./optimization.api');
      const result = await runOptimization({ data: { data: config } });

      console.log('[WS Hook] Optimization started via HTTP:', result);

      // Invalidate list to show the new optimization
      queryClient.invalidateQueries({ 
        queryKey: [OPTIMIZATION_KEY, 'list'] 
      });

      return result;
    }, [queryClient]),
    
    cancelOptimization: useCallback(async (optimizationId: string) => {
      console.log('[WS Hook] Cancelling optimization:', optimizationId);
      
      // Use HTTP API to cancel
      const { cancelOptimization } = await import('./optimization.api');
      await cancelOptimization({ data: { id: optimizationId } });
      
      // Invalidate queries to update status
      queryClient.invalidateQueries({ 
        queryKey: [OPTIMIZATION_KEY, optimizationId] 
      });
      queryClient.invalidateQueries({ 
        queryKey: [OPTIMIZATION_KEY, 'list'] 
      });
    }, [queryClient]),
  };
}

/**
 * Enhanced optimizations list hook that uses WebSocket for real-time updates
 * but still relies on HTTP for initial data and when no active optimizations
 */
export function useOptimizationsWS(filters?: { page?: number; pageSize?: number }) {
  const query = useQuery({
    queryKey: [OPTIMIZATION_KEY, 'list', filters],
    queryFn: async () => {
      const { getOptimizations } = await import('./optimization.api');
      return getOptimizations({ data: { filters } });
    },
    staleTime: 0,
    // Reduce polling frequency since WebSocket provides real-time updates for active optimizations
    refetchInterval: (query) => {
      const data = query.state.data?.data;
      if (!data || data.length === 0) return false;
      
      const terminalStatuses = [
        OptimizationStatus.COMPLETED,
        OptimizationStatus.FAILED,
        OptimizationStatus.CANCELLED,
      ];
      
      const hasActiveOptimizations = data.some(
        (opt) => !terminalStatuses.includes(opt.status)
      );
      
      // Poll less frequently since WebSocket handles real-time updates
      return hasActiveOptimizations ? 15000 : false; // Reduced from 5000ms to 15000ms
    },
  });

  // Initialize WebSocket connection when we have active optimizations
  useEffect(() => {
    const data = query.data?.data;
    if (!data || data.length === 0) return;

    const terminalStatuses = [
      OptimizationStatus.COMPLETED,
      OptimizationStatus.FAILED,
      OptimizationStatus.CANCELLED,
    ];

    const hasActiveOptimizations = data.some(
      (opt) => !terminalStatuses.includes(opt.status)
    );

    if (hasActiveOptimizations && !socketClient.isConnected) {
      console.log('[WS Hook] Auto-connecting WebSocket for active optimizations');
      socketClient.connect();
    }
  }, [query.data]);

  return query;
}