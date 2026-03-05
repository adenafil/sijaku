import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import Timetable from '@/components/timetable'

export const Route = createFileRoute('/timetable')({
  component: TimetableRoute,
})

function TimetableRoute() {
  return (
    <AuthenticatedLayout>
      <Timetable />
    </AuthenticatedLayout>
  )
}