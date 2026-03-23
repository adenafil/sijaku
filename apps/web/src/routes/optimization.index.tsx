import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import OptimizationPage from '@/components/optimization'

export const Route = createFileRoute('/optimization/')({
  component: OptimizationRoute,
})

function OptimizationRoute() {
  return (
    <AuthenticatedLayout>
      <OptimizationPage />
    </AuthenticatedLayout>
  )
}