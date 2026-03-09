import { createFileRoute, useParams } from '@tanstack/react-router'
import { Link, useNavigate } from '@tanstack/react-router'
import { 
  ArrowLeft, 
  Play, 
  Pause, 
  RotateCcw, 
  Calendar, 
  BarChart3, 
  Settings2,
  ChevronRight,
  Clock,
  Target,
  Thermometer,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Activity
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { useOptimization } from '@/integrations/api/optimization/optimization.hooks'
import { AuthenticatedLayout } from '@/components/authenticated-layout'

export const Route = createFileRoute('/optimization/$id/')({
  component: OptimizationDetailPage,
})

function OptimizationDetailPage() {
  const { id } = useParams({ from: '/optimization/$id/' })
  const navigate = useNavigate()
  const { data: optimization, isLoading } = useOptimization(id)

  if (isLoading) {
    return <OptimizationDetailSkeleton />
  }

  if (!optimization) {
    return (
      <AuthenticatedLayout>
        <div className="flex flex-col items-center justify-center min-h-[400px]">
          <XCircle className="h-12 w-12 text-destructive mb-4" />
          <h2 className="text-xl font-semibold">Optimization Not Found</h2>
          <p className="text-muted-foreground">The optimization you're looking for doesn't exist.</p>
          <Button 
            variant="outline" 
            className="mt-4"
            onClick={() => navigate({ to: '/optimization' })}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to List
          </Button>
        </div>
      </AuthenticatedLayout>
    )
  }

  const statusConfig = getStatusConfig(optimization.status)

  return (
    <>
      <DashboardHeader
        title={optimization.name}
        description={`Optimization details and results`}
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Navigation Breadcrumb */}
          <nav className="flex items-center text-sm text-muted-foreground">
            <Link to="/optimization" className="hover:text-foreground transition-colors">
              Optimizations
            </Link>
            <ChevronRight className="h-4 w-4 mx-2" />
            <span className="text-foreground font-medium truncate max-w-[200px]">
              {optimization.name}
            </span>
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
                <p className="text-sm text-muted-foreground">
                  Created {new Date(optimization.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {optimization.status === 'RUNNING' && (
                <Button variant="destructive">
                  <Pause className="mr-2 h-4 w-4" />
                  Stop
                </Button>
              )}
              {(optimization.status === 'COMPLETED' || optimization.status === 'FAILED') && (
                <Button variant="outline">
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Rerun
                </Button>
              )}
            </div>
          </div>

          {/* Main Content Tabs */}
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="grid w-full grid-cols-5 lg:w-fit">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="config">Configuration</TabsTrigger>
              <TabsTrigger value="metrics">Metrics</TabsTrigger>
              <TabsTrigger value="view-simple">Simple View</TabsTrigger>
              <TabsTrigger value="view-complex">Complex View</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              {/* Key Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard
                  title="Final Cost"
                  value={optimization.finalCost?.toString() ?? 'N/A'}
                  subtitle={optimization.initialCost ? `From ${optimization.initialCost}` : undefined}
                  icon={Target}
                  color="green"
                />
                <MetricCard
                  title="Iterations"
                  value={optimization.iterations?.toLocaleString() ?? 'N/A'}
                  subtitle="Total iterations"
                  icon={Activity}
                  color="blue"
                />
                <MetricCard
                  title="Execution Time"
                  value={optimization.executionTime ? formatDuration(optimization.executionTime) : 'N/A'}
                  subtitle="Total duration"
                  icon={Clock}
                  color="amber"
                />
                <MetricCard
                  title="Algorithm"
                  value={optimization.algorithmType}
                  subtitle="Optimization method"
                  icon={Settings2}
                  color="purple"
                />
              </div>

              {/* Violations Summary */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Constraint Violations
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
                      <div className="text-2xl font-bold text-destructive">{optimization.hardViolations}</div>
                      <div className="text-sm text-muted-foreground">Hard Violations</div>
                    </div>
                    <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{optimization.softViolations}</div>
                      <div className="text-sm text-muted-foreground">Soft Violations</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* View Schedule Buttons */}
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

            <TabsContent value="config">
              <ConfigurationPanel parameters={optimization.parameters} />
            </TabsContent>

            <TabsContent value="metrics">
              <MetricsPanel optimization={optimization} />
            </TabsContent>

            <TabsContent value="view-simple">
              <div className="text-center py-12">
                <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">Simple Schedule View</h3>
                <p className="text-muted-foreground mb-4">View class-based schedule with drag and drop functionality</p>
                <Link to="/optimization/$id/view-simple" params={{ id }}>
                  <Button>
                    <Calendar className="mr-2 h-4 w-4" />
                    Open Simple View
                  </Button>
                </Link>
              </div>
            </TabsContent>

            <TabsContent value="view-complex">
              <div className="text-center py-12">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">Complex Schedule View</h3>
                <p className="text-muted-foreground mb-4">View full timetable with all courses and rooms</p>
                <Link to="/optimization/$id/view-complex" params={{ id }}>
                  <Button>
                    <BarChart3 className="mr-2 h-4 w-4" />
                    Open Complex View
                  </Button>
                </Link>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </>
  )
}

// Helper Components
function MetricCard({ title, value, subtitle, icon: Icon, color }: {
  title: string
  value: string
  subtitle?: string
  icon: React.ComponentType<{ className?: string }>
  color: 'blue' | 'green' | 'amber' | 'purple' | 'red'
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
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="text-2xl font-bold">{value}</div>
            <div className="text-xs text-muted-foreground">{title}</div>
            {subtitle && <div className="text-xs text-muted-foreground/70">{subtitle}</div>}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ConfigurationPanel({ parameters }: { parameters: unknown }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Algorithm Configuration</CardTitle>
        <CardDescription>Parameters used for this optimization run</CardDescription>
      </CardHeader>
      <CardContent>
        <pre className="bg-muted p-4 rounded-lg overflow-auto text-sm">
          {JSON.stringify(parameters, null, 2)}
        </pre>
      </CardContent>
    </Card>
  )
}

function MetricsPanel({ optimization }: { optimization: unknown }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Detailed Metrics</CardTitle>
        <CardDescription>Performance metrics and statistics</CardDescription>
      </CardHeader>
      <CardContent>
        <pre className="bg-muted p-4 rounded-lg overflow-auto text-sm">
          {JSON.stringify(optimization, null, 2)}
        </pre>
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
          <Skeleton className="h-4 w-48" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-64" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        </div>
      </main>
    </>
  )
}

// Helper Functions
function getStatusConfig(status: string) {
  switch (status) {
    case 'RUNNING':
      return {
        icon: Activity,
        bgColor: 'bg-amber-500/10',
        borderColor: 'border-amber-500/20',
        textColor: 'text-amber-600 dark:text-amber-400',
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      }
    case 'COMPLETED':
      return {
        icon: CheckCircle2,
        bgColor: 'bg-emerald-500/10',
        borderColor: 'border-emerald-500/20',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      }
    case 'FAILED':
      return {
        icon: XCircle,
        bgColor: 'bg-destructive/10',
        borderColor: 'border-destructive/20',
        textColor: 'text-destructive',
        badgeClass: 'bg-destructive/10 text-destructive border-destructive/20',
      }
    case 'CANCELLED':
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

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`
  } else if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`
  } else {
    return `${seconds}s`
  }
}

import { AuthenticatedLayout } from '@/components/authenticated-layout'
