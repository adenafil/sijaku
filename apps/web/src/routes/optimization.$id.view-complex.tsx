import { useMemo } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, RefreshCw, XCircle } from 'lucide-react'

import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { DashboardHeader } from '@/components/dashboard-header'
import { OptimizationPlacementIssuesPanel } from '@/components/optimization/optimization-placement-issues-panel'
import SchedulePage from '@/components/schedule'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useOptimizationPlacementIssues } from '@/integrations/api/optimization'
import { useSchedules } from '@/integrations/api/schedules'
import { requireAuthBeforeLoad } from '@/lib/route-auth'
import { transformSchedulesToScheduleData } from '@/lib/schedule-transformer'

export const Route = createFileRoute('/optimization/$id/view-complex')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: ViewComplexPage,
})

function ViewComplexPage() {
  const { id } = Route.useParams()
  const { data: schedules, isLoading, error, refetch, isRefetching } = useSchedules({ optimizationId: id })
  const placementIssuesQuery = useOptimizationPlacementIssues(id)
  const scheduleData = useMemo(
    () => (schedules ? transformSchedulesToScheduleData(schedules) : undefined),
    [schedules],
  )

  if (isLoading) {
    return <ViewComplexSkeleton id={id} />
  }

  if (error || !schedules) {
    return (
      <AuthenticatedLayout defaultSidebarOpen={false}>
        <DashboardHeader title="View Detailed Schedule" description="Failed to load" />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-full">
            <div className="flex flex-col items-center justify-center min-h-[400px]">
              <XCircle className="h-12 w-12 text-destructive mb-4" />
              <h2 className="text-xl font-semibold">Failed to Load Schedule</h2>
              <p className="text-center text-muted-foreground">
                {error instanceof Error ? error.message : 'Could not load schedule data for this optimization.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button variant="default" onClick={() => refetch()} disabled={isRefetching}>
                  <RefreshCw className={`mr-2 h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`} />
                  Retry
                </Button>
                <Link to="/optimization/detail/$id" params={{ id }}>
                  <Button variant="outline">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Optimization Details
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </main>
      </AuthenticatedLayout>
    )
  }

  return (
    <AuthenticatedLayout defaultSidebarOpen={false}>
      <SchedulePage
        data={scheduleData}
        optimizationId={id}
        density="compact"
        interactionMode="direct-edit"
        enableMobileDirectEditAssist
        repairIssues={placementIssuesQuery.data}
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

function ViewComplexSkeleton({ id }: { id: string }) {
  const gridRows = Array.from({ length: 6 }, (_, index) => index)
  const gridColumns = Array.from({ length: 6 }, (_, index) => index)

  return (
    <AuthenticatedLayout defaultSidebarOpen={false}>
      <DashboardHeader title="View Detailed Schedule" description="Loading schedule data..." />
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-8 min-w-0">
        <div className="mx-auto w-full max-w-full min-w-0 space-y-6 overflow-x-hidden">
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
              <div className="space-y-2">
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-7 w-36 rounded-full" />
              <Skeleton className="h-7 w-28 rounded-full" />
            </div>
          </div>

          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <CardTitle>
                    <Skeleton className="h-6 w-32" />
                  </CardTitle>
                  <Skeleton className="hidden h-7 w-36 rounded-full md:block" />
                </div>
                <Skeleton className="h-9 w-32 rounded-md" />
              </div>
            </CardHeader>
            <CardContent className="pt-0 overflow-x-hidden">
              <div className="min-w-0 rounded-lg border border-border/60 bg-muted/10 p-3">
                <div className="mb-3 grid grid-cols-[80px_repeat(6,minmax(96px,1fr))] gap-2 overflow-hidden">
                  <Skeleton className="h-8 rounded-md" />
                  {gridColumns.map((column) => (
                    <Skeleton key={column} className="h-8 rounded-md" />
                  ))}
                </div>
                <div className="h-[460px] space-y-2 overflow-hidden md:h-[560px]">
                  {gridRows.map((row) => (
                    <div
                      key={row}
                      className="grid grid-cols-[80px_repeat(6,minmax(96px,1fr))] gap-2"
                    >
                      <Skeleton className="h-20 rounded-md" />
                      {gridColumns.map((column) => (
                        <div key={column} className="space-y-2 rounded-md border border-border/40 p-2">
                          {(row + column) % 3 === 0 ? (
                            <>
                              <Skeleton className="h-3 w-3/4" />
                              <Skeleton className="h-3 w-1/2" />
                              <Skeleton className="h-5 w-full rounded" />
                            </>
                          ) : (
                            <Skeleton className="h-16 w-full rounded" />
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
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
