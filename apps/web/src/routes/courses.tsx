import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import CoursesPage from '@/components/courses'

export const Route = createFileRoute('/courses')({
  component: CoursesRoute,
})

function CoursesRoute() {
  return (
    <AuthenticatedLayout>
      <CoursesPage />
    </AuthenticatedLayout>
  )
}