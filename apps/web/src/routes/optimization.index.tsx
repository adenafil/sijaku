import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import OptimizationPage from '@/components/optimization'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/optimization/')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: OptimizationRoute,
})

function OptimizationRoute() {
  return (
    <AuthenticatedLayout>
      <OptimizationPage />
    </AuthenticatedLayout>
  )
}
