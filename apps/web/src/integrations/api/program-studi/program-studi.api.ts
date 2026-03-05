import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders, getResponseHeaders } from '@tanstack/react-start/server';
import type { ProgramStudi } from './program-studi.types';

const API_URL = process.env.API_URL || 'http://localhost:3000';
const BASE_URL = '/program-studi';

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
      const error = await response.json().catch(() => ({ message: 'Failed to fetch program studi' }));
      throw new Error(error.message || 'Failed to fetch program studi');
    }

    return response.json();
  });

export const getProgramStudiById = createServerFn({ method: 'GET' })
  .handler(async ({ data }: { data: { id: string } }): Promise<ProgramStudi> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      headers: getAuthHeaders(),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to fetch program studi' }));
      throw new Error(error.message || 'Failed to fetch program studi');
    }

    return response.json();
  });

export const createProgramStudi = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { data: any } }): Promise<ProgramStudi> => {
    const response = await fetch(`${API_URL}${BASE_URL}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to create program studi' }));
      throw new Error(error.message || 'Failed to create program studi');
    }

    return response.json();
  });

export const updateProgramStudi = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string; data: any } }): Promise<ProgramStudi> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data.data),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to update program studi' }));
      throw new Error(error.message || 'Failed to update program studi');
    }

    return response.json();
  });

export const deleteProgramStudi = createServerFn({ method: 'POST' })
  .handler(async ({ data }: { data: { id: string } }): Promise<void> => {
    const response = await fetch(`${API_URL}${BASE_URL}/${data.id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });

    forwardCookies(response);

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Failed to delete program studi' }));
      throw new Error(error.message || 'Failed to delete program studi');
    }
  });
