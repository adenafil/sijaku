import { createServerFn } from '@tanstack/react-start';
import { apiFetchJson } from '../server-api-client';
import {
  createProgramStudiInputSchema,
  idInputSchema,
  updateProgramStudiInputSchema,
  validateWith,
} from '../server-function-schemas';
import type {
  ProgramStudi,
  ProgramStudiManagementItem,
} from './program-studi.types';

const BASE_URL = '/program-studi';

export const getProgramStudi = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ProgramStudi[]> => {
    return apiFetchJson<ProgramStudi[]>(BASE_URL, {
      errorMessage: 'Failed to fetch program studi',
    });
  },
);

export const getProgramStudiById = createServerFn({ method: 'GET' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<ProgramStudi> => {
    return apiFetchJson<ProgramStudi>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to fetch program studi',
    });
  });

export const getProgramStudiManagement = createServerFn({
  method: 'GET',
}).handler(async (): Promise<ProgramStudiManagementItem[]> => {
  return apiFetchJson<ProgramStudiManagementItem[]>(`${BASE_URL}/management`, {
    errorMessage: 'Failed to fetch program studi management data',
  });
});

export const createProgramStudi = createServerFn({ method: 'POST' })
  .validator(validateWith(createProgramStudiInputSchema))
  .handler(async ({ data }): Promise<ProgramStudi> => {
    return apiFetchJson<ProgramStudi>(BASE_URL, {
      errorMessage: 'Failed to create program studi',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data.data),
    });
  });

export const updateProgramStudi = createServerFn({ method: 'POST' })
  .validator(validateWith(updateProgramStudiInputSchema))
  .handler(async ({ data }): Promise<ProgramStudi> => {
    return apiFetchJson<ProgramStudi>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to update program studi',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.data),
    });
  });

export const deleteProgramStudi = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<void> => {
    await apiFetchJson<void>(`${BASE_URL}/${data.id}`, {
      errorMessage: 'Failed to delete program studi',
      forwardCookies: true,
      method: 'DELETE',
    });
  });
