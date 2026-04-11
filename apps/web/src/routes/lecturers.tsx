import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import LecturersPage from '@/components/lecturers'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/lecturers')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: LecturersRoute,
})

function LecturersRoute() {
  return (
    <AuthenticatedLayout>
      <LecturersPage />
    </AuthenticatedLayout>
  )
}
