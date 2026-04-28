import { createServerFn } from '@tanstack/react-start';
import { apiFetchJson } from '../server-api-client';
import type {
  CreateProgramStudiDto,
  ProgramStudi,
  UpdateProgramStudiDto,
} from './program-studi.types';

const BASE_URL = '/program-studi';

type ProgramStudiIdInput = { id: string };
type CreateProgramStudiInput = { data: CreateProgramStudiDto };
type UpdateProgramStudiInput = { id: string; data: UpdateProgramStudiDto };

export const getProgramStudi = createServerFn({ method: 'GET' })
  .handler(async (): Promise<ProgramStudi[]> => {
    return apiFetchJson<ProgramStudi[]>(BASE_URL, {
      errorMessage: 'Failed to fetch program studi',
    });
  });

export const getProgramStudiById = createServerFn({ method: 'GET' })
  .inputValidator((data: ProgramStudiIdInput) => data)
  .handler(async ({ data }): Promise<ProgramStudi> => {
    return apiFetchJson<ProgramStudi>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch program studi',
    });
  });

export const createProgramStudi = createServerFn({ method: 'POST' })
  .inputValidator((data: CreateProgramStudiInput) => data)
  .handler(async ({ data }): Promise<ProgramStudi> => {
    return apiFetchJson<ProgramStudi>(BASE_URL, {
      errorMessage: 'Failed to create program studi',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const updateProgramStudi = createServerFn({ method: 'POST' })
  .inputValidator((data: UpdateProgramStudiInput) => data)
  .handler(async ({ data }): Promise<ProgramStudi> => {
    return apiFetchJson<ProgramStudi>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update program studi',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteProgramStudi = createServerFn({ method: 'POST' })
  .inputValidator((data: ProgramStudiIdInput) => data)
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete program studi',
      forwardCookies: true,
      method: 'DELETE',
    });
  });
