import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { ScheduleSimple } from '@/components/schedule-simple'

export const Route = createFileRoute('/schedule-simple')({
  component: ScheduleSimpleRoute,
})

function ScheduleSimpleRoute() {
  return (
    <AuthenticatedLayout>
      <ScheduleSimple />
    </AuthenticatedLayout>
  )
}