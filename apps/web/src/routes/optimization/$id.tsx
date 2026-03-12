import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'

export const Route = createFileRoute('/optimization/$id')({
  component: OptimizationDetailLayout,
  // Handle both /optimization/$id and /optimization/$id/ URLs
  beforeLoad: ({ location }) => {
    // If accessing without trailing slash and no child route, redirect to trailing slash version
    if (!location.pathname.endsWith('/') && !location.pathname.split('/').slice(3).filter(Boolean).length) {
      throw redirect({
        to: location.pathname + '/',
        search: location.search,
        hash: location.hash,
      })
    }
  },
})

function OptimizationDetailLayout() {
  return (
    <AuthenticatedLayout>
      <Outlet />
    </AuthenticatedLayout>
  )
}
