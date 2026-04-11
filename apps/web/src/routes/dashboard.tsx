import DashboardPage from '@/components/dashboard'
import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: RouteComponent,
})

function RouteComponent() {
  return (
    <AuthenticatedLayout>
      <DashboardPage />
    </AuthenticatedLayout>
  )
}
