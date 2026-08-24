import { createFileRoute, redirect } from '@tanstack/react-router'
import LoginPage from '@/components/login'
import { serverGetSession } from '@/integrations/auth/auth-server'
import { isAuthCheckFailedError } from '@/lib/auth-state'
import { logger } from '@/lib/logger'
import { getInitialSetupStatus } from '@/integrations/api/initial-setup'

function validateLoginSearch(search: Record<string, unknown>) {
  return {
    redirect:
      typeof search.redirect === 'string' && search.redirect.startsWith('/')
        ? search.redirect
        : undefined,
    reason: search.reason === 'expired' ? 'expired' : undefined,
  } as const
}

export const Route = createFileRoute('/login')({
  validateSearch: validateLoginSearch,
  beforeLoad: async ({ search }) => {
    const setup = await getInitialSetupStatus()
    if (setup.phase === 'UNCLAIMED') {
      throw redirect({ href: '/setup' })
    }

    let session = null

    try {
      session = await serverGetSession()
    } catch (error) {
      if (isAuthCheckFailedError(error)) {
        logger.error('[Auth] Login route session precheck failed')
        return
      }

      throw error
    }

    if (session) {
      throw redirect({ href: search.redirect || '/dashboard' })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <LoginPage />
}
