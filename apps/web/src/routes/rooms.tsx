import { createFileRoute } from '@tanstack/react-router'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import RoomsPage from '@/components/rooms'

export const Route = createFileRoute('/rooms')({
  component: RoomsRoute,
})

function RoomsRoute() {
  return (
    <AuthenticatedLayout>
      <RoomsPage />
    </AuthenticatedLayout>
  )
}