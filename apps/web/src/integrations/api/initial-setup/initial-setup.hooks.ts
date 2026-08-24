import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { AUTH_SESSION_QUERY_KEY } from '@/lib/auth-state'
import {
  claimInitialAdmin,
  completeInitialSetup,
  getInitialSetupStatus,
} from './initial-setup.api'
import type {
  ClaimInitialAdminDto,
  CompleteInitialSetupDto,
} from './initial-setup.types'

export const INITIAL_SETUP_STATUS_KEY = ['initial-setup', 'status'] as const

export function useInitialSetupStatus() {
  return useQuery({
    queryKey: INITIAL_SETUP_STATUS_KEY,
    queryFn: () => getInitialSetupStatus(),
    staleTime: 30_000,
    retry: 1,
  })
}

export function useClaimInitialAdmin() {
  return useMutation({
    mutationFn: (data: ClaimInitialAdminDto) => claimInitialAdmin({ data }),
    retry: false,
  })
}

export function useCompleteInitialSetup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CompleteInitialSetupDto) =>
      completeInitialSetup({ data }),
    retry: false,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: INITIAL_SETUP_STATUS_KEY }),
        queryClient.invalidateQueries({ queryKey: AUTH_SESSION_QUERY_KEY }),
      ])
    },
  })
}
