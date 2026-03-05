import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import MonitorPage from '@/components/monitor'

export const Route = createFileRoute('/monitor')({
  component: MonitorRoute,
})

function MonitorRoute() {
  return (
    <AuthenticatedLayout>
      <MonitorPage />
    </AuthenticatedLayout>
  )
}