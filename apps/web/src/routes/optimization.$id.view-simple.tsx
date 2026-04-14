import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, XCircle } from 'lucide-react'

import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { DashboardHeader } from '@/components/dashboard-header'
import { ScheduleSimple } from '@/components/schedule-simple'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useSchedules } from '@/integrations/api/schedules'
import { requireAuthBeforeLoad } from '@/lib/route-auth'
import { transformSchedulesToScheduleData } from '@/lib/schedule-transformer'

type ScheduleViewBasis = 'class' | 'lecturer' | 'room'

const BASIS_TITLES: Record<ScheduleViewBasis, string> = {
  class: 'View Schedules Based on Class',
  lecturer: 'View Schedules Based on Lecturer',
  room: 'View Schedules Based on Room',
}

function normalizeBasis(value: unknown): ScheduleViewBasis {
  if (value === 'lecturer' || value === 'room') return value
  return 'class'
}

export const Route = createFileRoute('/optimization/$id/view-simple')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  validateSearch: (search: Record<string, unknown>) => ({
    basis: normalizeBasis(search.basis),
  }),
  component: ViewSimplePage,
})

function ViewSimplePage() {
  const { id } = Route.useParams()
  const { basis } = Route.useSearch()
  const navigate = Route.useNavigate()
  const headerTitle = BASIS_TITLES[basis]
  const { data: schedules, isLoading, error } = useSchedules({ optimizationId: id })

  if (isLoading) {
    return (
      <AuthenticatedLayout defaultSidebarOpen={false}>
        <DashboardHeader title={headerTitle} description="Loading schedule data..." />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-full space-y-6">
            <Link to="/optimization/detail/$id" params={{ id }} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Optimization Details
            </Link>
            <div className="space-y-4">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-[400px] w-full" />
            </div>
          </div>
        </main>
      </AuthenticatedLayout>
    )
  }

  if (error || !schedules) {
    return (
      <AuthenticatedLayout defaultSidebarOpen={false}>
        <DashboardHeader title={headerTitle} description="Failed to load" />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-full">
            <div className="flex flex-col items-center justify-center min-h-[400px]">
              <XCircle className="h-12 w-12 text-destructive mb-4" />
              <h2 className="text-xl font-semibold">Failed to Load Schedule</h2>
              <p className="text-muted-foreground">
                {error instanceof Error ? error.message : 'Could not load schedule data for this optimization.'}
              </p>
              <Link to="/optimization/detail/$id" params={{ id }}>
                <Button variant="outline" className="mt-4">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Optimization Details
                </Button>
              </Link>
            </div>
          </div>
        </main>
      </AuthenticatedLayout>
    )
  }

  const scheduleData = transformSchedulesToScheduleData(schedules)

  return (
    <AuthenticatedLayout defaultSidebarOpen={false}>
      <ScheduleSimple
        data={scheduleData}
        optimizationId={id}
        initialBasis={basis}
        onBasisChange={(nextBasis) => {
          navigate({
            search: (prev) => ({
              ...prev,
              basis: nextBasis,
            }),
          })
        }}
      />
    </AuthenticatedLayout>
  )
}
