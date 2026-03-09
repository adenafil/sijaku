import { createFileRoute, Outlet } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'

export const Route = createFileRoute('/optimization/$id')({
  component: OptimizationDetailLayout,
})

function OptimizationDetailLayout() {
  return (
    <AuthenticatedLayout>
      <Outlet />
    </AuthenticatedLayout>
  )
}
