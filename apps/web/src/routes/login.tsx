import { createFileRoute, redirect } from '@tanstack/react-router'
import LoginPage from '@/components/login'
import { serverGetSession } from '@/integrations/auth/auth-server'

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
    const session = await serverGetSession()

    if (session) {
      throw redirect({ href: search.redirect || '/dashboard' })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <LoginPage />
}
