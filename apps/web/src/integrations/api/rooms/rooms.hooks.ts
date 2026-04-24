import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
  DASHBOARD_STATS_QUERY_KEY,
} from '../dashboard/dashboard.hooks';
import { invalidateMany } from '../query-invalidation';
import {
  getRooms,
  getRoomById,
  createRoom,
  updateRoom,
  bulkDeleteRooms,
  deleteRoom,
  getAvailableRooms,
  toggleRoomActive,
  exportRooms,
} from './rooms.api';
import type { CreateRoomDto, UpdateRoomDto, RoomFilters, RoomAvailabilityQuery, PaginatedRooms } from './rooms.types';

const ROOMS_KEY = 'rooms';

export function useRooms(filters?: RoomFilters) {
  return useQuery<PaginatedRooms>({
    queryKey: [ROOMS_KEY, filters],
    queryFn: () => getRooms({ data: filters }),
    placeholderData: (previousData) => previousData,
    staleTime: 1000 * 60 * 5,
  });
}

export function useRoom(id: string) {
  return useQuery({
    queryKey: [ROOMS_KEY, id],
    queryFn: () => getRoomById({ data: { id } }),
    enabled: !!id,
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateRoomDto) => createRoom({ data: { data } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [ROOMS_KEY],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useUpdateRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateRoomDto }) =>
      updateRoom({ data: { id, data } }),
    onSuccess: async (_, variables) => {
      await invalidateMany(queryClient, [
        [ROOMS_KEY],
        [ROOMS_KEY, variables.id],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
      ]);
    },
  });
}

export function useDeleteRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteRoom({ data: { id } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [ROOMS_KEY],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useBulkDeleteRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      bulkDeleteRooms({ data: { ids } }),
    onSuccess: async () => {
      await invalidateMany(queryClient, [
        [ROOMS_KEY],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useAvailableRooms(query?: RoomAvailabilityQuery) {
  return useQuery({
    queryKey: [ROOMS_KEY, 'available', query],
    queryFn: () => getAvailableRooms({ data: { query } }),
    enabled: !!query?.day && !!query?.startTime && !!query?.endTime,
  });
}

export function useToggleRoomActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => toggleRoomActive({ data: { id } }),
    onSuccess: async (_, id) => {
      await invalidateMany(queryClient, [
        [ROOMS_KEY],
        [ROOMS_KEY, id],
        DASHBOARD_RECENT_ACTIVITY_QUERY_KEY,
        DASHBOARD_STATS_QUERY_KEY,
      ]);
    },
  });
}

export function useExportRooms() {
  return useMutation({
    mutationFn: () => exportRooms(),
  });
}
