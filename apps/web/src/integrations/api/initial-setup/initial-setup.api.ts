import { createServerFn } from '@tanstack/react-start'

import { apiFetchJson } from '../server-api-client'
import {
  claimInitialAdminSchema,
  completeInitialSetupSchema,
  validateWith,
} from '../server-function-schemas'
import type {
  ClaimInitialAdminDto,
  ClaimInitialAdminResult,
  CompleteInitialSetupDto,
  InitialSetupResult,
  InitialSetupStatus,
} from './initial-setup.types'

const BASE_URL = '/initial-setup'

export const getInitialSetupStatus = createServerFn({ method: 'GET' }).handler(
  async (): Promise<InitialSetupStatus> =>
    apiFetchJson<InitialSetupStatus>(`${BASE_URL}/status`, {
      errorMessage: 'Gagal memeriksa status initial setup',
    }),
)

export const claimInitialAdmin = createServerFn({ method: 'POST' })
  .validator(validateWith(claimInitialAdminSchema))
  .handler(async ({ data }: { data: ClaimInitialAdminDto }) =>
    apiFetchJson<ClaimInitialAdminResult>(`${BASE_URL}/claim-admin`, {
      method: 'POST',
      body: JSON.stringify(data),
      forwardCookies: true,
      errorMessage: 'Gagal membuat administrator pertama',
    }),
  )

export const completeInitialSetup = createServerFn({ method: 'POST' })
  .validator(validateWith(completeInitialSetupSchema))
  .handler(async ({ data }: { data: CompleteInitialSetupDto }) =>
    apiFetchJson<InitialSetupResult>(`${BASE_URL}/complete`, {
      method: 'POST',
      body: JSON.stringify(data),
      forwardCookies: true,
      errorMessage: 'Gagal menyelesaikan initial setup',
    }),
  )
