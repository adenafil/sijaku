import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';
import type {
  BulkDeleteResult,
  CreateRoomDto,
  PaginatedRooms,
  Room,
  RoomAvailabilityQuery,
  RoomFilters,
  UpdateRoomDto,
} from './rooms.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/rooms';
export const ROOMS_EXPORT_ENDPOINT = '/import/rooms/export';

// Helper to forward cookies from backend to client
function forwardCookies(response: Response) {
  const setCookieHeader = response.headers.get('set-cookie');
  if (setCookieHeader) {
    const resHeaders = getResponseHeaders();
    const cookies = setCookieHeader.split(',');
    cookies.forEach(cookie => {
      resHeaders.append('set-cookie', cookie.trim());
    });
  }
}

// Helper to get auth headers with cookies
function getAuthHeaders() {
  const headers = getRequestHeaders();
  return {
    'Content-Type': 'application/json',
    'Cookie': headers.get('cookie') || '',
    'Origin': 'http://localhost:3000',
  };
}

export const getRooms = createServerFn({ method: 'GET' })
  .inputValidator((filters?: RoomFilters) => filters)
  .handler(async ({ data: filters }): Promise<PaginatedRooms> => {
    const params = new URLSearchParams();

    if (filters?.page) params.append('page', String(filters.page));
    if (filters?.limit) params.append('limit', String(filters.limit));
    if (filters?.search) params.append('search', filters.search);
    if (filters?.type) params.append('type', filters.type);
    if (filters?.isActive !== undefined) params.append('isActive', String(filters.isActive));

    const queryString = params.toString();
    const url = `${API_URL}${BASE_URL}${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch rooms');
    }

    return response.json();
  });

export const getRoomById = createServerFn({ method: 'GET' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Room> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch room');
    }

    return response.json();
  });

export const createRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { data: CreateRoomDto }) => data)
  .handler(async ({ data }): Promise<Room> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to create room');
    }

    return response.json();
  });

export const updateRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string; data: UpdateRoomDto }) => data)
  .handler(async ({ data }): Promise<Room> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to update room');
    }

    return response.json();
  });

export const deleteRoom = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to delete room');
    }
  });

export const bulkDeleteRooms = createServerFn({ method: 'POST' })
  .inputValidator((data: { ids: string[] }) => data)
  .handler(async ({ data }): Promise<BulkDeleteResult> => {
    const response = await fetch(`${API_URL}${BASE_URL}/bulk-delete`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to delete rooms');
    }

    return response.json();
  });

export const getAvailableRooms = createServerFn({ method: 'GET' })
  .inputValidator((data?: { query?: RoomAvailabilityQuery }) => data)
  .handler(async ({ data }): Promise<Room[]> => {
    const params = new URLSearchParams();
    if (data?.query?.minCapacity) {
      params.append('minCapacity', String(data.query.minCapacity));
    }

    const queryString = params.toString();
    const url = `${API_URL}${BASE_URL}/available${queryString ? `?${queryString}` : ''}`;

    const response = await fetch(url, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch available rooms');
    }

    return response.json();
  });

export const toggleRoomActive = createServerFn({ method: 'POST' })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<Room> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}/toggle-active`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to toggle room status');
    }

    return response.json();
  });

export const exportRooms = createServerFn({ method: 'GET' })
  .handler(async (): Promise<{ data: string; contentType: string }> => {
    const response = await fetch(`${API_URL}${ROOMS_EXPORT_ENDPOINT}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to export rooms');
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const contentType = response.headers.get('content-type') || 'application/octet-stream';

    return { data: base64, contentType };
  });
