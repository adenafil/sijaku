import { createFileRoute, redirect } from '@tanstack/react-router'
import LoginPage from '@/components/login'
import { serverGetSession } from '@/integrations/auth/auth-server'

export const Route = createFileRoute('/login')({
  beforeLoad: async ({ search }) => {
    const session = await serverGetSession()

    // If already logged in, redirect to dashboard or the redirect URL
    if (session) {
      const redirectTo = '/dashboard'
      throw redirect({ to: redirectTo })
    }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return <LoginPage />
}
