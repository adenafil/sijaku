import { createServerFn } from '@tanstack/react-start';
import { apiFetchJson } from '../server-api-client';
import {
  createAcademicVersionSchema,
  idInputSchema,
  updateAcademicVersionInputSchema,
  updateOptimizationPreferencesSchema,
  updateSecuritySettingsSchema,
  validateWith,
} from '../server-function-schemas';
import type {
  AcademicVersion,
  GeneralSettings,
  IntegrationSettings,
  PublicRegistrationStatus,
  RegenerateIntegrationApiKeyResponse,
  SecuritySettings,
  UpdateSecuritySettingsDto,
} from './settings.types';

const BASE_URL = '/settings';

export const getPublicRegistrationStatus = createServerFn({
  method: 'GET',
}).handler(async (): Promise<PublicRegistrationStatus> => {
  return apiFetchJson<PublicRegistrationStatus>(
    `${BASE_URL}/public-registration`,
    {
      errorMessage: 'Failed to fetch public registration status',
    },
  );
});

export const getGeneralSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<GeneralSettings> => {
    return apiFetchJson<GeneralSettings>(`${BASE_URL}/general`, {
      errorMessage: 'Failed to fetch general settings',
    });
  },
);

export const getAcademicVersions = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AcademicVersion[]> => {
    return apiFetchJson<AcademicVersion[]>(`${BASE_URL}/versions`, {
      errorMessage: 'Failed to fetch academic versions',
    });
  },
);

export const getIntegrationSettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IntegrationSettings> => {
    return apiFetchJson<IntegrationSettings>('/integration/settings', {
      errorMessage: 'Failed to fetch integration settings',
    });
  },
);

export const getSecuritySettings = createServerFn({ method: 'GET' }).handler(
  async (): Promise<SecuritySettings> => {
    return apiFetchJson<SecuritySettings>(`${BASE_URL}/security`, {
      errorMessage: 'Failed to fetch security settings',
    });
  },
);

export const updateSecuritySettings = createServerFn({ method: 'POST' })
  .validator(validateWith(updateSecuritySettingsSchema))
  .handler(
    async ({
      data,
    }: {
      data: UpdateSecuritySettingsDto;
    }): Promise<SecuritySettings> => {
      return apiFetchJson<SecuritySettings>(`${BASE_URL}/security`, {
        errorMessage: 'Failed to update security settings',
        forwardCookies: true,
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },
  );

export const updateOptimizationPreferences = createServerFn({ method: 'POST' })
  .validator(validateWith(updateOptimizationPreferencesSchema))
  .handler(async ({ data }): Promise<GeneralSettings> => {
    return apiFetchJson<GeneralSettings>(
      `${BASE_URL}/optimization-preferences`,
      {
        errorMessage: 'Failed to update optimization preferences',
        forwardCookies: true,
        method: 'PUT',
        body: JSON.stringify(data),
      },
    );
  });

export const createAcademicVersion = createServerFn({ method: 'POST' })
  .validator(validateWith(createAcademicVersionSchema))
  .handler(async ({ data }): Promise<AcademicVersion> => {
    return apiFetchJson<AcademicVersion>(`${BASE_URL}/versions`, {
      errorMessage: 'Failed to create academic version',
      forwardCookies: true,
      method: 'POST',
      body: JSON.stringify(data),
    });
  });

export const activateAcademicVersion = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<GeneralSettings> => {
    return apiFetchJson<GeneralSettings>(
      `${BASE_URL}/versions/${data.id}/activate`,
      {
        errorMessage: 'Failed to activate academic version',
        forwardCookies: true,
        method: 'PUT',
      },
    );
  });

export const updateAcademicVersion = createServerFn({ method: 'POST' })
  .validator(validateWith(updateAcademicVersionInputSchema))
  .handler(async ({ data }): Promise<AcademicVersion> => {
    return apiFetchJson<AcademicVersion>(`${BASE_URL}/versions/${data.id}`, {
      errorMessage: 'Failed to update academic version',
      forwardCookies: true,
      method: 'PUT',
      body: JSON.stringify(data.payload),
    });
  });

export const deleteAcademicVersion = createServerFn({ method: 'POST' })
  .validator(validateWith(idInputSchema))
  .handler(async ({ data }): Promise<AcademicVersion> => {
    return apiFetchJson<AcademicVersion>(`${BASE_URL}/versions/${data.id}`, {
      errorMessage: 'Failed to delete academic version',
      forwardCookies: true,
      method: 'DELETE',
    });
  });

export const regenerateIntegrationApiKey = createServerFn({
  method: 'POST',
}).handler(async (): Promise<RegenerateIntegrationApiKeyResponse> => {
  return apiFetchJson<RegenerateIntegrationApiKeyResponse>(
    '/integration/settings/regenerate-key',
    {
      errorMessage: 'Failed to regenerate integration API key',
      forwardCookies: true,
      method: 'POST',
    },
  );
});
