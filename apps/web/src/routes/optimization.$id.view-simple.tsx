import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, XCircle } from 'lucide-react'

import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { DashboardHeader } from '@/components/dashboard-header'
import { OptimizationPlacementIssuesPanel } from '@/components/optimization/optimization-placement-issues-panel'
import { ScheduleSimple } from '@/components/schedule-simple'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useOptimizationPlacementIssues } from '@/integrations/api/optimization'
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
  const placementIssuesQuery = useOptimizationPlacementIssues(id)

  if (isLoading) {
    return <ViewSimpleSkeleton id={id} headerTitle={headerTitle} basis={basis} />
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
        repairIssues={placementIssuesQuery.data}
        onBasisChange={(nextBasis) => {
          navigate({
            search: (prev) => ({
              ...prev,
              basis: nextBasis,
            }),
          })
        }}
        footer={
          <OptimizationPlacementIssuesPanel
            issues={placementIssuesQuery.data}
            isLoading={placementIssuesQuery.isLoading}
            isError={placementIssuesQuery.isError}
          />
        }
      />
    </AuthenticatedLayout>
  )
}

function ViewSimpleSkeleton({
  id,
  headerTitle,
  basis,
}: {
  id: string
  headerTitle: string
  basis: ScheduleViewBasis
}) {
  const daySections = Array.from({ length: 5 }, (_, index) => index)
  const legendItems = Array.from({ length: 10 }, (_, index) => index)
  const titleWidth = basis === 'lecturer' ? 'w-72' : 'w-64'

  return (
    <AuthenticatedLayout defaultSidebarOpen={false}>
      <DashboardHeader title={headerTitle} description="Loading schedule data..." />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-full space-y-6">
          <Link
            to="/optimization/detail/$id"
            params={{ id }}
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Optimization Details
          </Link>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-xl" />
              <div className="min-w-0 space-y-2">
                <Skeleton className={`h-6 max-w-full ${titleWidth}`} />
                <Skeleton className="h-4 w-full max-w-md" />
              </div>
            </div>
          </div>

          <Card className="border-border/60">
            <CardContent className="py-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                  <Skeleton className="h-10 w-full rounded-md sm:w-[220px]" />
                  <Skeleton className="h-10 w-full rounded-md sm:w-[200px]" />
                  <Skeleton className="h-9 w-36 rounded-md" />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-7 w-36 rounded-full" />
                  <Skeleton className="h-9 w-24 rounded-md" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between gap-4">
                <CardTitle>
                  <Skeleton className="h-6 w-40" />
                </CardTitle>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="max-h-[600px] space-y-4 overflow-hidden pr-2">
                {daySections.map((day) => (
                  <div key={day} className="space-y-2">
                    <div className="border-b bg-card py-2">
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <div className="space-y-2">
                      {[0, 1].map((entry) => (
                        <div
                          key={entry}
                          className="flex items-start gap-3 rounded-lg border border-l-4 border-border/60 p-3"
                        >
                          <div className="flex min-w-[70px] flex-col items-center space-y-2 text-center">
                            <Skeleton className="h-3 w-12" />
                            <Skeleton className="h-3 w-10" />
                            <Skeleton className="h-5 w-12 rounded-full" />
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-2">
                                <Skeleton className="h-4 w-3/4" />
                                <Skeleton className="h-3 w-28" />
                              </div>
                              <Skeleton className="h-7 w-14 rounded-md" />
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              <Skeleton className="h-4 w-16" />
                              <Skeleton className="h-4 w-20" />
                              <Skeleton className="h-5 w-10 rounded-full" />
                            </div>
                            <Skeleton className="h-3 w-full max-w-sm" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                <Skeleton className="mr-2 h-4 w-24" />
                {legendItems.map((item) => (
                  <Skeleton key={item} className="h-5 w-24 rounded-full" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <div className="fixed bottom-4 right-4 z-30 sm:bottom-6 sm:right-6">
        <Skeleton className="h-14 w-14 rounded-full" />
      </div>
    </AuthenticatedLayout>
  )
}
