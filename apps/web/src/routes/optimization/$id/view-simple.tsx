import { createFileRoute, useParams } from '@tanstack/react-router'
import { ScheduleSimple } from '@/components/schedule-simple'

export const Route = createFileRoute('/optimization/$id/view-simple')({
  component: OptimizationViewSimplePage,
})

function OptimizationViewSimplePage() {
  const { id } = useParams({ from: '/optimization/$id/view-simple' })
  
  // TODO: Fetch optimization-specific schedule data using the ID
  // For now, using the existing ScheduleSimple component
  
  return <ScheduleSimple optimizationId={id} />
}
