import { createFileRoute } from '@tanstack/react-router'
import Timetable from '@/components/timetable'

export const Route = createFileRoute('/timetable')({
  validateSearch: (search: Record<string, unknown>) => ({
    class: typeof search.class === 'string' ? search.class : '',
    optimizationId:
      typeof search.optimizationId === 'string' ? search.optimizationId : '',
  }),
  component: TimetableRoute,
})

function TimetableRoute() {
  const search = Route.useSearch()

  return (
    <>
      <Timetable
        selectedClass={search.class || undefined}
        optimizationId={search.optimizationId || undefined}
        enforceBreakEmpty
      />
    </>
  )
}
