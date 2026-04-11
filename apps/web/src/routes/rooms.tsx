import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import RoomsPage from '@/components/rooms'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/rooms')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: RoomsRoute,
})

function RoomsRoute() {
  return (
    <AuthenticatedLayout>
      <RoomsPage />
    </AuthenticatedLayout>
  )
}
