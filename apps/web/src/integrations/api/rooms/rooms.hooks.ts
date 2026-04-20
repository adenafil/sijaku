import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY] });
    },
  });
}

export function useUpdateRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateRoomDto }) =>
      updateRoom({ data: { id, data } }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY] });
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY, variables.id] });
    },
  });
}

export function useDeleteRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteRoom({ data: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY] });
    },
  });
}

export function useBulkDeleteRoom() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: string[]) =>
      bulkDeleteRooms({ data: { ids } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY] });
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
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY] });
      queryClient.invalidateQueries({ queryKey: [ROOMS_KEY, id] });
    },
  });
}

export function useExportRooms() {
  return useMutation({
    mutationFn: () => exportRooms(),
  });
}
