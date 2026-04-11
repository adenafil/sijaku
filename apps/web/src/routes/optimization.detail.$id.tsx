import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ArrowLeft,
  Pause,
  RotateCcw,
  BarChart3,
  Settings2,
  ChevronRight,
  Clock,
  Target,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity,
  TrendingDown,
  Thermometer,
  Zap,
  Flame,
  Hash,
  Loader2
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { useOptimizationWS, useRunOptimizationWS, useOptimizationWebSocket } from '@/integrations/api/optimization/optimization-websocket.hooks'
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'
import { CostConvergenceChart } from '@/components/optimization/charts/cost-convergence-chart'
import type { OptimizationHistoryItem, OperatorStat, ViolationsData } from '@/integrations/api/optimization/optimization.types'
import { toast } from 'sonner'
import { AuthenticatedLayout } from '@/components/authenticated-layout'
import { ActiveOptimizationCard } from '@/components/optimization/active-optimization-card'
import { useValidateWithWorker } from '@/integrations/api/schedules'
import type { WorkerConstraintValidationResult } from '@/integrations/api/schedules'
import { requireAuthBeforeLoad } from '@/lib/route-auth'

export const Route = createFileRoute('/optimization/detail/$id')({
  beforeLoad: ({ location }) => requireAuthBeforeLoad(location),
  component: OptimizationDetailPage,
})

// Helper function to calculate metrics from history data
function calculateMetricsFromHistory(
  history: OptimizationHistoryItem[],
  duration?: string
) {
  if (!history || history.length === 0) {
    return undefined
  }

  const firstPoint = history[0]
  const lastPoint = history[history.length - 1]

  // Calculate initial and final costs
  const initialCost = firstPoint.bestCost ?? firstPoint.currentCost ?? 0
  const finalCost = lastPoint.bestCost ?? lastPoint.currentCost ?? 0

  // Use stored improvement from history if available, otherwise calculate
  // The improvement field represents percentage reduction from initial to best cost
  const improvement = lastPoint.improvement ?? (initialCost > 0 ? ((initialCost - finalCost) / initialCost) * 100 : 0)

  // Get final violations
  const hardViolations = lastPoint.hardViolations ?? 0
  const softViolations = lastPoint.softViolations ?? 0

  // v2.4.0: Use stored metrics from history (last iteration has cumulative counts)
  // These fields are stored in each iteration for complete history
  const acceptedMoves = lastPoint.acceptedMoves ?? 0
  const rejectedMoves = lastPoint.rejectedMoves ?? 0
  const totalReheats = lastPoint.totalReheats ?? 0
  const tabuHits = lastPoint.tabuHits ?? 0

  // Find convergence iteration (where bestCost stopped improving)
  // v2.4.0: Use stored convergenceIteration if available
  let convergenceIteration = lastPoint.iteration
  let lastBestCost = finalCost
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].bestCost !== lastBestCost) {
      convergenceIteration = history[i + 1]?.iteration ?? history[i].iteration
      break
    }
  }

  return {
    finalCost,
    initialCost,
    improvement,
    hardViolations,
    softViolations,
    totalIterations: lastPoint.iteration ?? history.length,
    totalReheats,
    tabuHits,
    acceptedMoves,
    rejectedMoves,
    duration: duration ?? 'N/A',
    convergenceIteration,
  }
}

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

  // Calculate metrics from history data (API no longer returns metrics field)
  const metrics = calculateMetricsFromHistory(history, optimization.duration as string | undefined)
  const operatorStats: OperatorStat[] = (optimization as any).operatorStats || []
  const violations: ViolationsData | undefined = (optimization as any).violations

  // Convert history to chart data format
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
              {(optimization.status === OptimizationStatus.COMPLETED || optimization.status === OptimizationStatus.FAILED) && (
                <Button variant="outline">
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Rerun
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

// Helper Components
function MetricCard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  color,
  trend,
  progress
}: {
  title: string
  value: string
  subtitle?: string
  icon: React.ComponentType<{ className?: string }>
  color: 'blue' | 'green' | 'amber' | 'purple' | 'red'
  trend?: string
  progress?: number
}) {
  const colorClasses = {
    blue: 'bg-chart-1/10 text-chart-1 border-chart-1/20',
    green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    purple: 'bg-chart-5/10 text-chart-5 border-chart-5/20',
    red: 'bg-destructive/10 text-destructive border-destructive/20',
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <div className="text-2xl font-bold truncate">{value}</div>
              {trend && (
                <span className="text-xs font-medium text-emerald-600 flex items-center">
                  <TrendingDown className="h-3 w-3 mr-0.5" />
                  {trend}
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground">{title}</div>
            {subtitle && <div className="text-xs text-muted-foreground/70">{subtitle}</div>}
            {progress !== undefined && (
              <div className="mt-2">
                <Progress value={progress} className="h-1" />
                <div className="text-xs text-muted-foreground mt-0.5">{progress.toFixed(0)}%</div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ViolationCard({ title, value, type }: { title: string; value: number; type: 'hard' | 'soft' | 'total' }) {
  const config = {
    hard: {
      bg: value === 0 ? 'bg-emerald-500/10' : 'bg-destructive/10',
      border: value === 0 ? 'border-emerald-500/20' : 'border-destructive/20',
      text: value === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive',
      icon: value === 0 ? CheckCircle2 : AlertTriangle,
    },
    soft: {
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      text: 'text-amber-600 dark:text-amber-400',
      icon: AlertTriangle,
    },
    total: {
      bg: 'bg-muted',
      border: 'border-border',
      text: 'text-foreground',
      icon: Hash,
    }
  }

  const { bg, border, text, icon: Icon } = config[type]

  return (
    <div className={`p-4 rounded-lg ${bg} border ${border} text-center`}>
      <Icon className={`h-5 w-5 mx-auto mb-2 ${text}`} />
      <div className={`text-2xl font-bold ${text}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{title}</div>
    </div>
  )
}

function OperatorStatsPanel({ operatorStats }: { operatorStats: OperatorStat[] }) {
  const sorted = [...operatorStats].sort((a, b) => b.attempts - a.attempts)
  const maxAttempts = Math.max(...sorted.map(s => s.attempts), 1)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart3 className="h-4 w-4" />
          Operator Statistics
        </CardTitle>
        <CardDescription>Performance breakdown of each neighborhood operator</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="text-left p-2 font-medium">Operator</th>
                <th className="text-right p-2 font-medium">Attempts</th>
                <th className="text-right p-2 font-medium">Improvements</th>
                <th className="text-right p-2 font-medium">Accepted</th>
                <th className="text-right p-2 font-medium">Success Rate</th>
                <th className="p-2 font-medium w-32">Usage</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((stat) => (
                <tr key={stat.operatorName} className="border-b border-border/50 hover:bg-muted/50">
                  <td className="p-2 font-medium">{stat.operatorName}</td>
                  <td className="p-2 text-right font-mono">{stat.attempts.toLocaleString()}</td>
                  <td className="p-2 text-right font-mono">
                    <span className={stat.improvements > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                      {stat.improvements.toLocaleString()}
                    </span>
                  </td>
                  <td className="p-2 text-right font-mono">{stat.accepted.toLocaleString()}</td>
                  <td className="p-2 text-right">
                    <Badge
                      variant="outline"
                      className={
                        stat.successRate >= 0.1
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                          : stat.successRate > 0
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                            : 'bg-muted text-muted-foreground border-border'
                      }
                    >
                      {(stat.successRate * 100).toFixed(1)}%
                    </Badge>
                  </td>
                  <td className="p-2">
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-chart-1 h-2 rounded-full transition-all"
                        style={{ width: `${(stat.attempts / maxAttempts) * 100}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function ViolationsPanel({
  violations,
  onRefreshCurrentState,
  isRefreshing,
  currentValidation,
  checkedAt,
}: {
  violations: ViolationsData
  onRefreshCurrentState: () => Promise<void>
  isRefreshing: boolean
  currentValidation: WorkerConstraintValidationResult | null
  checkedAt: string | null
}) {
  const totalHard = violations.hard.length
  const totalSoft = violations.soft.length

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Constraint Violations Detail
          </CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void onRefreshCurrentState()
            }}
            disabled={isRefreshing}
          >
            {isRefreshing ? 'Checking...' : 'Refresh Current State'}
          </Button>
        </div>
        <CardDescription>
          Historical snapshot: {totalHard} hard violation{totalHard !== 1 ? 's' : ''} and {totalSoft} soft violation{totalSoft !== 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentValidation && (
          <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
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

        {/* Hard Violations */}
        {violations.hard.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-2 mb-2">
              <XCircle className="h-4 w-4 text-destructive" />
              Hard Violations
              <Badge variant="destructive" className="ml-1">{totalHard}</Badge>
            </h4>
            <div className="space-y-2">
              {violations.hard.map((v, i) => (
                <div key={i} className="p-3 rounded-lg bg-destructive/5 border border-destructive/20">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-destructive">{v.constraintName}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 break-words">{v.description}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Soft Violations */}
        {violations.soft.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Soft Violations
              <Badge variant="outline" className="ml-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                {totalSoft}
              </Badge>
            </h4>
            <div className="overflow-auto max-h-[400px] space-y-2">
              {violations.soft.map((v, i) => (
                <div key={i} className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-amber-700 dark:text-amber-400">{v.constraintName}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 break-words">{v.description}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ConfigurationPanel({ config }: { config?: Record<string, unknown> }) {
  if (!config) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>No configuration data available</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const configGroups = [
    {
      title: 'Simulated Annealing',
      icon: Thermometer,
      items: [
        { key: 'initialTemperature', label: 'Initial Temperature', format: 'number' },
        { key: 'minTemperature', label: 'Min Temperature', format: 'scientific' },
        { key: 'coolingRate', label: 'Cooling Rate', format: 'decimal' },
        { key: 'maxIterations', label: 'Max Iterations', format: 'number' },
        { key: 'hardConstraintWeight', label: 'Hard Constraint Weight', format: 'number' },
      ]
    },
    {
      title: 'Reheating',
      icon: Flame,
      items: [
        { key: 'reheatingThreshold', label: 'Reheating Threshold', format: 'number' },
        { key: 'reheatingFactor', label: 'Reheating Factor', format: 'number' },
        { key: 'maxReheats', label: 'Max Reheats', format: 'number' },
      ]
    },
    {
      title: 'Tabu Search',
      icon: Hash,
      items: [
        { key: 'tabuSearchEnabled', label: 'Tabu Search', format: 'boolean' },
        { key: 'tabuTenure', label: 'Tabu Tenure', format: 'number' },
        { key: 'maxTabuListSize', label: 'Max Tabu List Size', format: 'number' },
        { key: 'aspirationEnabled', label: 'Aspiration', format: 'boolean' },
      ]
    },
    {
      title: 'Intensification',
      icon: Zap,
      items: [
        { key: 'enableIntensification', label: 'Intensification', format: 'boolean' },
        { key: 'intensificationIterations', label: 'Intensification Iterations', format: 'number' },
        { key: 'maxIntensificationAttempts', label: 'Max Attempts', format: 'number' },
        { key: 'intensificationStagnationLimit', label: 'Stagnation Limit', format: 'number' },
        { key: 'intensificationStartTemperatureMode', label: 'Start Temperature Mode', format: 'string' },
        { key: 'intensificationStartTempMultiplier', label: 'Start Temp Multiplier', format: 'decimal' },
        { key: 'intensificationStartTempCapRatio', label: 'Start Temp Cap Ratio', format: 'decimal' },
        { key: 'intensificationUseTabu', label: 'Use Tabu', format: 'boolean' },
        { key: 'intensificationTargetedSelectionRate', label: 'Targeted Selection Rate', format: 'percentage' },
        { key: 'intensificationEarlyStopNoBestImproveIterations', label: 'Early Stop Iterations', format: 'number' },
        { key: 'intensificationBudgetFractionOfMaxIterations', label: 'Budget Fraction', format: 'percentage' },
        { key: 'operatorSelectionMode', label: 'Operator Selection Mode', format: 'string' },
        { key: 'intensificationTargetedOperatorNames', label: 'Targeted Operators', format: 'list' },
      ]
    },
  ]

  return (
    <div className="space-y-6">
      {configGroups.map((group) => (
        <Card key={group.title}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <group.icon className="h-4 w-4" />
              {group.title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {group.items.map((item) => {
                const value = config[item.key]
                if (value === undefined) return null
                
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="text-xs text-muted-foreground">{item.label}</div>
                    <div className="font-medium">
                      {item.format === 'boolean' ? (
                        value ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Enabled
                          </span>
                        ) : (
                          <span className="text-muted-foreground flex items-center gap-1">
                            <XCircle className="h-3 w-3" /> Disabled
                          </span>
                        )
                      ) : item.format === 'scientific' ? (
                        Number(value).toExponential(1)
                      ) : item.format === 'decimal' ? (
                        Number(value).toFixed(4)
                      ) : item.format === 'percentage' ? (
                        `${(Number(value) * 100).toFixed(2)}%`
                      ) : item.format === 'string' ? (
                        String(value)
                      ) : item.format === 'list' ? (
                        Array.isArray(value) && value.length > 0
                          ? value.join(', ')
                          : '-'
                      ) : (
                        Number(value).toLocaleString()
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

function HistoryPanel({ history }: { history: OptimizationHistoryItem[] }) {
  if (history.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Iteration History</CardTitle>
          <CardDescription>No history data available</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Iteration History</CardTitle>
        <CardDescription>Recorded iterations during optimization ({history.length} snapshots)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto max-h-[600px]">
          <table className="w-full text-sm min-w-[1200px]">
            <thead className="bg-muted sticky top-0 z-10">
              <tr>
                <th className="text-left p-2 font-medium sticky left-0 bg-muted">Iteration</th>
                <th className="text-right p-2 font-medium">Phase</th>
                <th className="text-right p-2 font-medium">Current Cost</th>
                <th className="text-right p-2 font-medium">Best Cost</th>
                <th className="text-right p-2 font-medium">Improvement</th>
                <th className="text-right p-2 font-medium">Hard V.</th>
                <th className="text-right p-2 font-medium">Soft V.</th>
                <th className="text-right p-2 font-medium">Temperature</th>
                <th className="text-right p-2 font-medium">Tabu Hits</th>
                <th className="text-right p-2 font-medium">Tabu Size</th>
                <th className="text-right p-2 font-medium">Accepted</th>
                <th className="text-right p-2 font-medium">Rejected</th>
                <th className="text-right p-2 font-medium">Reheats</th>
                <th className="text-right p-2 font-medium">Stagnation</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item, index) => (
                <tr key={index} className="border-b border-border/50 hover:bg-muted/50">
                  <td className="p-2 font-mono sticky left-0 bg-background">{item.iteration.toLocaleString()}</td>
                  <td className="p-2 text-right">
                    <Badge variant="outline" className="text-xs">
                      {item.phase ?? '-'}
                    </Badge>
                  </td>
                  <td className="p-2 text-right font-mono">{item.currentCost.toFixed(2)}</td>
                  <td className="p-2 text-right font-mono font-semibold">{item.bestCost.toFixed(2)}</td>
                  <td className="p-2 text-right">
                    <span className={item.improvement && item.improvement > 0 ? 'text-emerald-600' : 'text-muted-foreground'}>
                      {item.improvement !== undefined ? `${item.improvement.toFixed(2)}%` : '-'}
                    </span>
                  </td>
                  <td className="p-2 text-right">
                    <span className={item.hardViolations === 0 ? 'text-emerald-600' : 'text-destructive'}>
                      {item.hardViolations}
                    </span>
                  </td>
                  <td className="p-2 text-right text-amber-600">{item.softViolations}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">
                    {item.temperature.toExponential(2)}
                  </td>
                  <td className="p-2 text-right font-mono">{item.tabuHits ?? 0}</td>
                  <td className="p-2 text-right font-mono">{item.tabuListSize ?? item.tabuSize ?? 0}</td>
                  <td className="p-2 text-right font-mono text-emerald-600">{item.acceptedMoves ?? 0}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">{item.rejectedMoves ?? 0}</td>
                  <td className="p-2 text-right font-mono">{item.totalReheats ?? 0}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">{item.stagnationCount ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function OptimizationDetailSkeleton() {
  return (
    <>
      <DashboardHeader title="Loading..." description="Fetching optimization details" />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="h-4 w-48 bg-muted rounded animate-pulse" />
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-muted animate-pulse" />
            <div className="space-y-2">
              <div className="h-6 w-64 bg-muted rounded animate-pulse" />
              <div className="h-4 w-32 bg-muted rounded animate-pulse" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-muted rounded animate-pulse" />
            ))}
          </div>
        </div>
      </main>
    </>
  )
}

// Helper Functions
function getStatusConfig(status: OptimizationStatus | string) {
  switch (status) {
    case OptimizationStatus.RUNNING:
      return {
        icon: Activity,
        bgColor: 'bg-amber-500/10',
        borderColor: 'border-amber-500/20',
        textColor: 'text-amber-600 dark:text-amber-400',
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      }
    case OptimizationStatus.COMPLETED:
      return {
        icon: CheckCircle2,
        bgColor: 'bg-emerald-500/10',
        borderColor: 'border-emerald-500/20',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      }
    case OptimizationStatus.FAILED:
      return {
        icon: XCircle,
        bgColor: 'bg-destructive/10',
        borderColor: 'border-destructive/20',
        textColor: 'text-destructive',
        badgeClass: 'bg-destructive/10 text-destructive border-destructive/20',
      }
    case OptimizationStatus.CANCELLED:
      return {
        icon: Pause,
        bgColor: 'bg-muted',
        borderColor: 'border-border',
        textColor: 'text-muted-foreground',
        badgeClass: 'bg-muted text-muted-foreground border-border',
      }
    default:
      return {
        icon: Activity,
        bgColor: 'bg-blue-500/10',
        borderColor: 'border-blue-500/20',
        textColor: 'text-blue-600 dark:text-blue-400',
        badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
      }
  }
}
