import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import LecturersPage from '@/components/lecturers'

export const Route = createFileRoute('/lecturers')({
  component: LecturersRoute,
})

function LecturersRoute() {
  return (
    <AuthenticatedLayout>
      <LecturersPage />
    </AuthenticatedLayout>
  )
}