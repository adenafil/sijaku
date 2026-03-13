import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ArrowLeft,
  Pause,
  RotateCcw,
  Calendar,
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
  CheckCheck,
  Flame,
  Hash,
  Loader2
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { useOptimizationWS, useRunOptimizationWS, useOptimizationWebSocket } from '@/integrations/api/optimization/optimization-websocket.hooks'
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'
import { CostConvergenceChart } from '@/components/optimization/charts/cost-convergence-chart'
import { TemperatureChart } from '@/components/optimization/charts/temperature-chart'
import { ViolationsChart } from '@/components/optimization/charts/violations-chart'
import type { OptimizationHistoryItem, OperatorStat, ViolationsData } from '@/integrations/api/optimization/optimization.types'
import { toast } from 'sonner'
import { AuthenticatedLayout } from '@/components/authenticated-layout'

export const Route = createFileRoute('/optimization/detail/$id')({
  component: OptimizationDetailPage,
})

function OptimizationDetailPage() {
  const { id } = Route.useParams()
  const { data: optimization, isLoading } = useOptimizationWS(id)
  const { cancelOptimization } = useRunOptimizationWS()
  const [isCancelling, setIsCancelling] = useState(false)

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
  const metrics = optimization.metrics
  const config = optimization.config || optimization.parameters
  const history = optimization.history || []
  const operatorStats: OperatorStat[] = (optimization as any).operatorStats || []
  const violations: ViolationsData | undefined = (optimization as any).violations

  // Convert history to chart data format
  const chartData: OptimizationHistoryItem[] = history.map(h => ({
    iteration: h.iteration,
    currentCost: h.currentCost,
    bestCost: h.bestCost,
    temperature: h.temperature,
    hardViolations: h.hardViolations,
    softViolations: h.softViolations,
    tabuListSize: h.tabuListSize,
    accepted: h.accepted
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
            <TabsList className="grid w-full grid-cols-5 lg:w-fit">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="charts">Charts</TabsTrigger>
              <TabsTrigger value="config">Configuration</TabsTrigger>
              <TabsTrigger value="metrics">Metrics</TabsTrigger>
              <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                  title="Best Cost"
                  value={metrics?.finalCost?.toFixed(2) ?? "N/A"}
                  subtitle={metrics?.initialCost ? `From ${metrics.initialCost.toFixed(2)}` : undefined}
                  icon={Target}
                  color="green"
                  trend={metrics?.initialCost && metrics?.finalCost ? `${((1 - metrics.finalCost / metrics.initialCost) * 100).toFixed(1)}%↓` : undefined}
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
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Constraint Violations
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4">
                    <ViolationCard title="Hard Violations" value={metrics?.hardViolations ?? 0} type="hard" />
                    <ViolationCard title="Soft Violations" value={metrics?.softViolations ?? 0} type="soft" />
                    <ViolationCard title="Total Violations" value={(metrics?.hardViolations ?? 0) + (metrics?.softViolations ?? 0)} type="total" />
                  </div>
                </CardContent>
              </Card>

              {metrics && (metrics.acceptedMoves !== undefined || metrics.rejectedMoves !== undefined) && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Zap className="h-4 w-4" />
                      Move Statistics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <StatItem label="Accepted" value={metrics.acceptedMoves ?? 0} icon={CheckCheck} />
                      <StatItem label="Rejected" value={metrics.rejectedMoves ?? 0} icon={XCircle} />
                      <StatItem label="Total Reheats" value={metrics.totalReheats ?? 0} icon={Flame} />
                      <StatItem label="Tabu Hits" value={metrics.tabuHits ?? 0} icon={Hash} />
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Operator Statistics */}
              {operatorStats.length > 0 && (
                <OperatorStatsPanel operatorStats={operatorStats} />
              )}

              {/* Constraint Violations Detail */}
              {violations && (violations.hard.length > 0 || violations.soft.length > 0) && (
                <ViolationsPanel violations={violations} />
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Link to="/optimization/$id/view-simple" params={{ id }}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-chart-4/10 border border-chart-4/20 group-hover:bg-chart-4/20 transition-colors">
                          <Calendar className="h-6 w-6 text-chart-4" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-foreground">Simple Schedule View</h3>
                          <p className="text-sm text-muted-foreground">Class-based schedule with drag and drop</p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>

                <Link to="/optimization/$id/view-complex" params={{ id }}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer group">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-chart-1/10 border border-chart-1/20 group-hover:bg-chart-1/20 transition-colors">
                          <BarChart3 className="h-6 w-6 text-chart-1" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-foreground">Complex Schedule View</h3>
                          <p className="text-sm text-muted-foreground">Full timetable with all courses and rooms</p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              </div>
            </TabsContent>

            <TabsContent value="charts" className="space-y-6">
              {chartData.length > 0 ? (
                <>
                  <CostConvergenceChart data={chartData} title="Cost Convergence" description="Best and current cost over iterations" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <TemperatureChart data={chartData} title="Temperature" description="Simulated annealing temperature" />
                    <ViolationsChart data={chartData} title="Constraint Violations" description="Hard and soft violations over time" />
                  </div>
                </>
              ) : (
                <div className="text-center py-12">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No Chart Data</h3>
                  <p className="text-muted-foreground">Charts will be available once the optimization starts generating data.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="config">
              <ConfigurationPanel config={config} />
            </TabsContent>

            <TabsContent value="metrics">
              <MetricsPanel metrics={metrics} />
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
    purple: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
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

function StatItem({ label, value, icon: Icon }: { label: string; value: number; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-4 w-4 text-muted-foreground" />
      <div>
        <div className="text-lg font-semibold">{value.toLocaleString()}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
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

function ViolationsPanel({ violations }: { violations: ViolationsData }) {
  const totalHard = violations.hard.length
  const totalSoft = violations.soft.length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          Constraint Violations Detail
        </CardTitle>
        <CardDescription>
          {totalHard} hard violation{totalHard !== 1 ? 's' : ''} and {totalSoft} soft violation{totalSoft !== 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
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

function MetricsPanel({ metrics }: { metrics?: Record<string, unknown> }) {
  if (!metrics) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Metrics</CardTitle>
          <CardDescription>No metrics data available</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const metricItems = [
    { key: 'finalCost', label: 'Final Cost', format: 'number' },
    { key: 'initialCost', label: 'Initial Cost', format: 'number' },
    { key: 'improvement', label: 'Improvement', format: 'percentage' },
    { key: 'hardViolations', label: 'Hard Violations', format: 'number' },
    { key: 'softViolations', label: 'Soft Violations', format: 'number' },
    { key: 'totalIterations', label: 'Total Iterations', format: 'number' },
    { key: 'totalReheats', label: 'Total Reheats', format: 'number' },
    { key: 'tabuHits', label: 'Tabu Hits', format: 'number' },
    { key: 'acceptedMoves', label: 'Accepted Moves', format: 'number' },
    { key: 'rejectedMoves', label: 'Rejected Moves', format: 'number' },
    { key: 'duration', label: 'Duration', format: 'string' },
    { key: 'convergenceIteration', label: 'Convergence Iteration', format: 'number' },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detailed Metrics</CardTitle>
        <CardDescription>Complete performance metrics and statistics</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {metricItems.map((item) => {
            const value = metrics[item.key]
            if (value === undefined || value === null) return null

            return (
              <div key={item.key} className="p-3 rounded-lg bg-muted/50">
                <div className="text-xs text-muted-foreground mb-1">{item.label}</div>
                <div className="font-mono font-medium">
                  {item.format === 'percentage' && typeof value === 'number' ? (
                    `${value.toFixed(2)}%`
                  ) : item.format === 'number' && typeof value === 'number' ? (
                    value.toLocaleString()
                  ) : (
                    String(value)
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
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
        <div className="overflow-auto max-h-[500px]">
          <table className="w-full text-sm">
            <thead className="bg-muted sticky top-0">
              <tr>
                <th className="text-left p-2 font-medium">Iteration</th>
                <th className="text-right p-2 font-medium">Current Cost</th>
                <th className="text-right p-2 font-medium">Best Cost</th>
                <th className="text-right p-2 font-medium">Hard V.</th>
                <th className="text-right p-2 font-medium">Soft V.</th>
                <th className="text-right p-2 font-medium">Temperature</th>
                <th className="text-center p-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item, index) => (
                <tr key={index} className="border-b border-border/50 hover:bg-muted/50">
                  <td className="p-2 font-mono">{item.iteration.toLocaleString()}</td>
                  <td className="p-2 text-right font-mono">{item.currentCost.toFixed(2)}</td>
                  <td className="p-2 text-right font-mono">{item.bestCost.toFixed(2)}</td>
                  <td className="p-2 text-right">
                    <span className={item.hardViolations === 0 ? 'text-emerald-600' : 'text-destructive'}>
                      {item.hardViolations}
                    </span>
                  </td>
                  <td className="p-2 text-right text-amber-600">{item.softViolations}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">
                    {item.temperature.toExponential(2)}
                  </td>
                  <td className="p-2 text-center">
                    {item.accepted ? (
                      <span className="text-emerald-600 text-xs">Accepted</span>
                    ) : (
                      <span className="text-muted-foreground text-xs">Rejected</span>
                    )}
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