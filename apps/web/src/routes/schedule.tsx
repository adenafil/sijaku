import { createFileRoute, ClientOnly } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import SchedulePage from '@/components/schedule'

export const Route = createFileRoute('/schedule')({
  component: ScheduleRoute,
  ssr: false,
})

function ScheduleRoute() {
  return (
    <AuthenticatedLayout>
      <ClientOnly fallback={<div>Loading...</div>}>
        <SchedulePage />
      </ClientOnly>
    </AuthenticatedLayout>
  )
}