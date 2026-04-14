import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, RefreshCw, XCircle } from 'lucide-react'

import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { DashboardHeader } from '@/components/dashboard-header'
import SchedulePage from '@/components/schedule'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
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

  if (isLoading) {
    return (
      <AuthenticatedLayout defaultSidebarOpen={false}>
        <DashboardHeader title="View Detailed Schedule" description="Loading schedule data..." />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-full space-y-6">
            <Link to="/optimization/detail/$id" params={{ id }} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Optimization Details
            </Link>
            <Card className="border-border/60 bg-gradient-to-b from-background to-muted/20">
              <CardContent className="space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Skeleton className="h-9 w-36 rounded-lg" />
                  <Skeleton className="h-9 w-40 rounded-lg" />
                  <Skeleton className="h-9 w-32 rounded-lg" />
                </div>
                <div className="space-y-3 rounded-xl border border-border/60 p-3">
                  <Skeleton className="h-4 w-56" />
                  <Skeleton className="h-[480px] w-full rounded-lg" />
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </AuthenticatedLayout>
    )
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

  const scheduleData = transformSchedulesToScheduleData(schedules)

  return (
    <AuthenticatedLayout defaultSidebarOpen={false}>
      <SchedulePage
        data={scheduleData}
        optimizationId={id}
        density="compact"
        interactionMode="direct-edit"
        enableMobileDirectEditAssist
      />
    </AuthenticatedLayout>
  )
}
