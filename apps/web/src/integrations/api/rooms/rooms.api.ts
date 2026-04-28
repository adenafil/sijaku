import { createServerFn } from '@tanstack/react-start';
import {
  apiFetchBlobAsBase64,
  apiFetchJson,
  buildQueryString,
} from '../server-api-client';
import type {
  BulkDeleteResult,
  CreateRoomDto,
  PaginatedRooms,
  Room,
  RoomAvailabilityQuery,
  RoomFilters,
  UpdateRoomDto,
} from './rooms.types';

const BASE_URL = '/rooms';
export const ROOMS_EXPORT_ENDPOINT = '/import/rooms/export';

export const getRooms = createServerFn({ method: 'GET' })
  .inputValidator((filters?: RoomFilters) => filters)
  .handler(async ({ data: filters }): Promise<PaginatedRooms> => {
    return apiFetchJson<PaginatedRooms>(`${BASE_URL}${buildQueryString(filters)}`, {
      errorMessage: 'Failed to fetch rooms',
    });
  });

export const getRoomById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Room> => {
    return apiFetchJson<Room>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch room',
    });
  });

export const createRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateRoomDto }) => data)
  .handler(async ({ data }): Promise<Room> => {
    return apiFetchJson<Room>(BASE_URL, {
      errorMessage: 'Failed to create room',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const updateRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: UpdateRoomDto }) => data)
  .handler(async ({ data }): Promise<Room> => {
    return apiFetchJson<Room>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update room',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete room',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const bulkDeleteRooms = createServerFn({ method: 'POST' })
  .inputValidator((data: { ids: string[] }) => data)
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    return apiFetchJson<BulkDeleteResult>(`${BASE_URL}/bulk-delete`, {
      errorMessage: 'Failed to delete rooms',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data),
    });
  });

export const getAvailableRooms = createServerFn({ method: 'GET' })
  .inputValidator((data?: { query?: RoomAvailabilityQuery }) => data)
  .handler(async ({ data }): Promise<Room[]> => {
    return apiFetchJson<Room[]>(
      `${BASE_URL}/available${buildQueryString(data?.query)}`,
      { errorMessage: 'Failed to fetch available rooms' },
    );
  });

export const toggleRoomActive = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Room> => {
    return apiFetchJson<Room>(`${BASE_URL}/${data.id}/toggle-active`, {
      errorMessage: 'Failed to toggle room status',
      forwardCookies: true,
      method: 'POST',
    });
  });

export const exportRooms = createServerFn({ method: 'GET' })
  .handler(async (): Promise<{ data: string; contentType: string }> => {
    return apiFetchBlobAsBase64(ROOMS_EXPORT_ENDPOINT, {
      errorMessage: 'Failed to export rooms',
    });
  });
