import { createFileRoute, redirect } from '@tanstack/react-router'

import InitialSetupPage from '@/components/initial-setup'
import { getInitialSetupStatus } from '@/integrations/api/initial-setup'
import { serverGetSession } from '@/integrations/auth/auth-server'

export const Route = createFileRoute('/setup')({
  beforeLoad: async () => {
    const status = await getInitialSetupStatus()
    if (status.phase === 'UNCLAIMED') return

    const session = await serverGetSession()
    if (status.phase === 'COMPLETED') {
      throw redirect({ href: session ? '/dashboard' : '/login' })
    }
    if (!session) {
      throw redirect({ href: '/login?redirect=/setup' })
    }
  },
  component: InitialSetupPage,
})
