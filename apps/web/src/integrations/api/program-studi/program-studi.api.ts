import { createServerFn } from '@tanstack/react-start';
import { apiClient } from '@/lib/api-client';
import type { ProgramStudi } from './program-studi.types';

const BASE_URL = '/program-studi';

export const getProgramStudi = createServerFn({ method: 'GET' })
  .handler(async (): Promise<ProgramStudi[]> => {
    const response = await apiClient.get<ProgramStudi[]>(BASE_URL);
    return response.data;
  });

export const getProgramStudiById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<ProgramStudi> => {
    const response = await apiClient.get<ProgramStudi>(`${BASE_URL}/${data.id}`);
    return response.data;
  });

export const createProgramStudi = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<ProgramStudi> => {
    const response = await apiClient.post<ProgramStudi>(BASE_URL, data.data);
    return response.data;
  });

export const updateProgramStudi = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string; data: any } }): Promise<ProgramStudi> => {
    const response = await apiClient.put<ProgramStudi>(`${BASE_URL}/${data.id}`, data.data);
    return response.data;
  });

export const deleteProgramStudi = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    await apiClient.delete(`${BASE_URL}/${data.id}`);
  });
