import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import { throwApiError } from '@/lib/auth-state';
import type {
  CreateProgramStudiDto,
  ProgramStudi,
  UpdateProgramStudiDto,
} from './program-studi.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/program-studi';

type ProgramStudiIdInput = { id: string };
type CreateProgramStudiInput = { data: CreateProgramStudiDto };
type UpdateProgramStudiInput = { id: string; data: UpdateProgramStudiDto };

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

export const getProgramStudi = createServerFn({ method: 'GET' })
  .handler(async (): Promise<ProgramStudi[]> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch program studi');
    }

    return response.json();
  });

export const getProgramStudiById = createServerFn({ method: 'GET' })
  .inputValidator((data: ProgramStudiIdInput) => data)
  .handler(async ({ data }): Promise<ProgramStudi> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      await throwApiError(response, 'Failed to fetch program studi');
    }

    return response.json();
  });

export const createProgramStudi = createServerFn({ method: 'POST' })
  .inputValidator((data: CreateProgramStudiInput) => data)
  .handler(async ({ data }): Promise<ProgramStudi> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to create program studi');
    }

    return response.json();
  });

export const updateProgramStudi = createServerFn({ method: 'POST' })
  .inputValidator((data: UpdateProgramStudiInput) => data)
  .handler(async ({ data }): Promise<ProgramStudi> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to update program studi');
    }

    return response.json();
  });

export const deleteProgramStudi = createServerFn({ method: 'POST' })
  .inputValidator((data: ProgramStudiIdInput) => data)
  .handler(async ({ data }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      await throwApiError(response, 'Failed to delete program studi');
    }
  });
