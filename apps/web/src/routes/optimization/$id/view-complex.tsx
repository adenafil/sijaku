import { createFileRoute, useParams } from '@tanstack/react-router'
import SchedulePage from '@/components/schedule'

export const Route = createFileRoute('/optimization/$id/view-complex')({
  component: OptimizationViewComplexPage,
})

function OptimizationViewComplexPage() {
  const { id } = useParams({ from: '/optimization/$id/view-complex' })
  
  // TODO: Fetch optimization-specific schedule data using the ID
  // For now, using the existing SchedulePage component
  
  return <SchedulePage optimizationId={id} />
}
