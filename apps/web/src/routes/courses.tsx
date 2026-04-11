import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import CoursesPage from '@/components/courses'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/courses')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: CoursesRoute,
})

function CoursesRoute() {
  return (
    <AuthenticatedLayout>
      <CoursesPage />
    </AuthenticatedLayout>
  )
}
