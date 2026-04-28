import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ArrowLeft,
  Pause,
  Settings2,
  ChevronRight,
  Clock,
  Target,
  AlertTriangle,
  XCircle,
  Activity,
  Loader2
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useOptimizationWS, useRunOptimizationWS, useOptimizationWebSocket } from '@/integrations/api/optimization/optimization-websocket.hooks'
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'
import { CostConvergenceChart } from '@/components/optimization/charts/cost-convergence-chart'
import type {
  OptimizationHistoryItem,
  OperatorStat,
  ViolationsData,
} from '@/integrations/api/optimization/optimization.types'
import { toast } from 'sonner'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { ActiveOptimizationCard } from '@/components/optimization/active-optimization-card'
import { useValidateWithWorker } from '@/integrations/api/schedules'
import type { WorkerConstraintValidationResult } from '@/integrations/api/schedules'
import { requireAuthBeforeLoad } from '@/lib/route-auth'
import { calculateMetricsFromHistory } from '@/lib/optimization-metrics'
import {
  MetricCard,
  OperatorStatsPanel,
  ViolationCard,
} from '@/components/optimization/detail/optimization-overview-panel'
import { ViolationsPanel } from '@/components/optimization/detail/optimization-violations-panel'
import { ConfigurationPanel } from '@/components/optimization/detail/optimization-configuration-panel'
import { HistoryPanel } from '@/components/optimization/detail/optimization-history-panel'
import { OptimizationDetailSkeleton } from '@/components/optimization/detail/optimization-detail-skeleton'
import { getStatusConfig } from '@/components/optimization/detail/optimization-detail.helpers'

export const Route = createFileRoute('/optimization/detail/$id')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: OptimizationDetailPage,
})

function OptimizationDetailPage() {
  const { id } = Route.useParams()
  const { data: optimization, isLoading } = useOptimizationWS(id)
  const { cancelOptimization } = useRunOptimizationWS()
  const [isCancelling, setIsCancelling] = useState(false)
  const [currentValidation, setCurrentValidation] = useState<WorkerConstraintValidationResult | null>(null)
  const [checkedAt, setCheckedAt] = useState<string | null>(null)
  const validateMutation = useValidateWithWorker()

  // Initialize WebSocket connection for real-time updates
  useOptimizationWebSocket()

  if (isLoading) {
    return (
      <AuthenticatedLayout>
        <OptimizationDetailSkeleton />
      </AuthenticatedLayout>
    )
  }

  if (!optimization) {
    return (
      <AuthenticatedLayout>
        <div className="flex flex-col items-center justify-center min-h-[400px]">
          <XCircle className="h-12 w-12 text-destructive mb-4" />
          <h2 className="text-xl font-semibold">Optimization Not Found</h2>
          <p className="text-muted-foreground">The optimization you're looking for doesn't exist.</p>
          <Link to="/optimization">
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to List
            </Button>
          </Link>
        </div>
      </AuthenticatedLayout>
    )
  }

  const statusConfig = getStatusConfig(optimization.status)
  const config = optimization.config || optimization.parameters
  const history = optimization.history || []

  const metrics = calculateMetricsFromHistory(history, optimization.duration as string | undefined)
  const operatorStats: OperatorStat[] = optimization.operatorStats || []
  const violations: ViolationsData | undefined = optimization.violations

  const chartData: OptimizationHistoryItem[] = history.map((h: OptimizationHistoryItem) => ({
    iteration: h.iteration,
    currentCost: h.currentCost,
    bestCost: h.bestCost,
    temperature: h.temperature,
    hardViolations: h.hardViolations,
    softViolations: h.softViolations,
    tabuListSize: h.tabuListSize,
  }))

  const handleCancel = async () => {
    if (isCancelling) return
    setIsCancelling(true)
    try {
      await cancelOptimization(id)
      toast.success('Optimization cancelled')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to cancel optimization')
    } finally {
      setIsCancelling(false)
    }
  }

  const handleRefreshCurrentConstraints = async () => {
    try {
      const result = await validateMutation.mutateAsync({
        optimizationId: id,
        changes: [],
      })
      setCurrentValidation(result)
      setCheckedAt(new Date().toISOString())
      toast.success('Current schedule constraints refreshed')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to refresh current constraints')
    }
  }

  return (
    <AuthenticatedLayout>
      <DashboardHeader title={optimization.name || "Optimization Detail"} description={`${optimization.algorithmType || "HYBRID"} Algorithm • Started ${new Date(optimization.createdAt).toLocaleString()}`} />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Navigation Breadcrumb */}
          <nav className="flex items-center text-sm text-muted-foreground">
            <Link to="/optimization" className="hover:text-foreground transition-colors">
              Optimizations
            </Link>
            <ChevronRight className="h-4 w-4 mx-2" />
            <span className="text-foreground font-medium truncate max-w-[200px]">{optimization.name}</span>
          </nav>

          {/* Status & Quick Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-xl ${statusConfig.bgColor} border ${statusConfig.borderColor}`}>
                <statusConfig.icon className={`h-5 w-5 ${statusConfig.textColor}`} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-semibold text-foreground">{optimization.name}</h2>
                  <Badge variant="outline" className={statusConfig.badgeClass}>
                    {optimization.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{metrics?.duration ? `Duration: ${metrics.duration}` : `Created ${new Date(optimization.createdAt).toLocaleString()}`}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {optimization.status === OptimizationStatus.RUNNING && (
                <Button variant="destructive" onClick={handleCancel} disabled={isCancelling}>
                  {isCancelling ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Pause className="mr-2 h-4 w-4" />
                  )}
                  {isCancelling ? 'Stopping...' : 'Stop'}
                </Button>
              )}
              {optimization.status === OptimizationStatus.RUNNING && (
                <Link to="/optimization/monitor/$id" params={{ id }}>
                  <Button variant="outline">
                    <Activity className="mr-2 h-4 w-4" />
                    Monitor
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Main Content Tabs */}
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-4 lg:w-fit">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="violations">Violations</TabsTrigger>
              <TabsTrigger value="config">Configuration</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              {/* Active Optimization Card - shown only when running */}
              {optimization.status === OptimizationStatus.RUNNING && history.length > 0 && (
                <ActiveOptimizationCard
                  data={{
                    optimizationId: id,
                    iteration: history[history.length - 1].iteration,
                    currentCost: history[history.length - 1].currentCost,
                    bestCost: history[history.length - 1].bestCost,
                    temperature: history[history.length - 1].temperature,
                    hardViolations: history[history.length - 1].hardViolations,
                    softViolations: history[history.length - 1].softViolations,
                    tabuHits: history[history.length - 1].tabuHits ?? 0,
                    tabuSize: history[history.length - 1].tabuListSize ?? history[history.length - 1].tabuSize ?? 0,
                    progress: config?.maxIterations
                      ? ((history[history.length - 1].iteration / (config.maxIterations as number)) * 100)
                      : 0,
                    initialCost: history[0]?.bestCost ?? history[0]?.currentCost ?? 0,
                    improvement: history[history.length - 1].improvement ?? 0,
                    timestamp: Date.now(),
                    acceptedMoves: history[history.length - 1].acceptedMoves ?? 0,
                    rejectedMoves: history[history.length - 1].rejectedMoves ?? 0,
                    totalReheats: history[history.length - 1].totalReheats ?? 0,
                    convergenceIteration: history[history.length - 1].convergenceIteration ?? 0,
                    stagnationCount: history[history.length - 1].stagnationCount ?? 0,
                    phase: history[history.length - 1].phase ?? 'phase1',
                  }}
                  maxIterations={(config?.maxIterations as number) ?? 20000}
                  onStop={handleCancel}
                  isStopping={isCancelling}
                />
              )}

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                  title="Best Cost"
                  value={metrics?.finalCost?.toFixed(2) ?? "N/A"}
                  subtitle={metrics?.initialCost ? `From ${metrics.initialCost.toFixed(2)}` : undefined}
                  icon={Target}
                  color="green"
                  trend={metrics?.improvement !== undefined ? `${metrics.improvement.toFixed(1)}%↓` : undefined}
                />
                <MetricCard
                  title="Iterations"
                  value={metrics?.totalIterations?.toLocaleString() ?? "N/A"}
                  subtitle={`of ${config?.maxIterations?.toLocaleString() ?? "?"}`}
                  icon={Activity}
                  color="blue"
                  progress={config?.maxIterations && metrics?.totalIterations ? (metrics.totalIterations / config.maxIterations) * 100 : undefined}
                />
                <MetricCard title="Duration" value={metrics?.duration ?? "N/A"} subtitle="Total time" icon={Clock} color="amber" />
                <MetricCard title="Algorithm" value={optimization.algorithmType || "HYBRID"} subtitle={config?.tabuSearchEnabled ? "SA + Tabu Search" : "SA Only"} icon={Settings2} color="purple" />
              </div>

              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Constraint Violations
                    </CardTitle>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRefreshCurrentConstraints}
                      disabled={validateMutation.isPending}
                    >
                      {validateMutation.isPending ? 'Checking...' : 'Refresh Current State'}
                    </Button>
                  </div>
                  <CardDescription>
                    Overview data is historical snapshot from optimization run. Use refresh to check current schedule state.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4">
                    <ViolationCard title="Hard Violations" value={metrics?.hardViolations ?? 0} type="hard" />
                    <ViolationCard title="Soft Violations" value={metrics?.softViolations ?? 0} type="soft" />
                    <ViolationCard title="Total Violations" value={(metrics?.hardViolations ?? 0) + (metrics?.softViolations ?? 0)} type="total" />
                  </div>

                  {currentValidation && (
                    <div className="mt-4 rounded-lg border border-border/60 bg-muted/20 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">Current Schedule Check</p>
                        <p className="text-xs text-muted-foreground">
                          {checkedAt ? `Checked at ${new Date(checkedAt).toLocaleString()}` : ''}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Hard: {currentValidation.summary.hardViolationCount} • Soft: {currentValidation.summary.softViolationCount} • Score: {(currentValidation.summary.score * 100).toFixed(1)}%
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Cost Convergence Chart */}
              {chartData.length > 0 && (
                <CostConvergenceChart data={chartData} />
              )}

              {/* Operator Statistics */}
              {operatorStats.length > 0 && (
                <OperatorStatsPanel operatorStats={operatorStats} />
              )}

            </TabsContent>

            <TabsContent value="violations" className="space-y-6">
              {violations && (violations.hard.length > 0 || violations.soft.length > 0) ? (
                <ViolationsPanel
                  violations={violations}
                  onRefreshCurrentState={handleRefreshCurrentConstraints}
                  isRefreshing={validateMutation.isPending}
                  currentValidation={currentValidation}
                  checkedAt={checkedAt}
                />
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Constraint Violations Detail</CardTitle>
                    <CardDescription>No violation data available for this optimization run.</CardDescription>
                  </CardHeader>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="config">
              <ConfigurationPanel config={config} />
            </TabsContent>

            <TabsContent value="history">
              <HistoryPanel history={history} />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </AuthenticatedLayout>
  );
}
