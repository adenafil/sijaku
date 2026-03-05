import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { Room } from './rooms.types';

const BASE_URL = '/rooms';

export const getRooms = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Room[]> => {
    const response = await apiClient.get<Room[]>(BASE_URL);
    return response.data;
  });

export const getRoomById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<Room> => {
    const response = await apiClient.get<Room>(`${BASE_URL}/${data.id}`);
    return response.data;
  });

export const createRoom = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<Room> => {
    const response = await apiClient.post<Room>(BASE_URL, data.data);
    return response.data;
  });

export const updateRoom = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string; data: any } }): Promise<Room> => {
    const response = await apiClient.put<Room>(`${BASE_URL}/${data.id}`, data.data);
    return response.data;
  });

export const deleteRoom = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.id}`);
  });

export const getAvailableRooms = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data?: { query?: any } }): Promise<Room[]> => {
    const response = await apiClient.get<Room[]>(`${BASE_URL}/available`, {
      params: data?.query,
    });
    return response.data;
  });

export const toggleRoomActive = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<Room> => {
    const response = await apiClient.post<Room>(`${BASE_URL}/${data.id}/toggle-active`);
    return response.data;
  });

export const exportRooms = createServerFn({ method: 'GET' })
  .handler(async (): Promise<Blob> => {
    const response = await apiClient.get(`${BASE_URL}/export`, {
      responseType: 'blob',
    });
    return response.data;
  });
