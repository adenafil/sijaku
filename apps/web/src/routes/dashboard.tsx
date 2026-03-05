import DashboardPage from '@/components/dashboard'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { serverGetSession } from '@/integrations/auth/auth-server'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: async ({ location }) => {
    const session = await serverGetSession()
    
    if (!session) {
      throw redirect({
        to: '/login',
        search: { redirect: location.pathname },
      })
    }
    
    return { session }
  },
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <AuthenticatedLayout>
      <DashboardPage />
    </AuthenticatedLayout>
  )
}
