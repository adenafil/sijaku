import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import MonitorPage from '@/components/monitor'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/monitor')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: MonitorRoute,
})

function MonitorRoute() {
  return (
    <AuthenticatedLayout>
      <MonitorPage />
    </AuthenticatedLayout>
  )
}
