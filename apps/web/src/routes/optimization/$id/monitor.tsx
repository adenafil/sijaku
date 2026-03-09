import { createFileRoute, useParams } from '@tanstack/react-router'
import { Link } from '@tanstack/react-router'
import { 
  ArrowLeft, 
  Activity, 
  Target, 
  Thermometer, 
  AlertTriangle, 
  ListX,
  Play,
  Pause,
  RotateCcw,
  BarChart3,
  Zap,
  Flame,
  TrendingDown,
  Clock
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

export const Route = createFileRoute('/optimization/$id/monitor')({
  component: OptimizationMonitorPage,
})

// Mock data for demonstration
const mockProgress = {
  currentIteration: 15432,
  maxIterations: 20000,
  percentage: 77.16,
  currentCost: 2150,
  bestCost: 1250,
  temperature: 342.5,
  hardViolations: 0,
  softViolations: 15,
  tabuHits: 2341,
  tabuListSize: 50,
}

const mockChartData = Array.from({ length: 200 }, (_, i) => ({
  iteration: i * 100,
  currentCost: 48500 * Math.exp(-i * 0.02) + 1000 + Math.random() * 500,
  bestCost: 48500 * Math.exp(-i * 0.025) + 1000,
  temperature: 100000 * Math.pow(0.9995, i * 100),
  hardViolations: Math.max(0, 15 - Math.floor(i * 0.1)),
  softViolations: Math.max(10, 89 - Math.floor(i * 0.4)),
  tabuHits: Math.floor(i * 12),
}))

function OptimizationMonitorPage() {
  const { id } = useParams({ from: '/optimization/$id/monitor' })
  const isRunning = true // TODO: Check actual status

  return (
    <>
      <DashboardHeader
        title="Optimization Monitor"
        description="Real-time monitoring of optimization progress"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Back Navigation */}
          <Link 
            to="/optimization/$id" 
            params={{ id }}
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Optimization Details
          </Link>

          {/* Control Panel */}
          <Card className="border-border/60 shadow-sm">
            <CardHeader className="pb-4 bg-muted/30">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                    <Activity className="size-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">Optimization Progress</CardTitle>
                    <p className="text-sm text-muted-foreground">Monitor and control the optimization process</p>
                  </div>
                </div>                
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="animate-pulse bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />
                    Running
                  </Badge>
                  <Button variant="destructive" size="sm">
                    <Pause className="mr-2 size-4" />
                    Stop
                  </Button>
                  <Button variant="outline" size="sm">
                    <RotateCcw className="mr-2 size-4" />
                    Reset
                  </Button>
                </div>
              </div>
            </CardHeader>            
            <CardContent className="pt-6">
              <div className="space-y-6">
                {/* Progress Bar */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium">Optimization Progress</span>
                    <span className="text-foreground font-semibold">
                      {mockProgress.currentIteration.toLocaleString()} / {mockProgress.maxIterations.toLocaleString()}
                    </span>
                  </div>                  
                  <Progress value={mockProgress.percentage} className="h-3" />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{mockProgress.percentage.toFixed(1)}% Complete</span>
                    <span>ETA: ~5 minutes remaining</span>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <StatCard
                    label="Best Cost"
                    value={mockProgress.bestCost.toLocaleString()}
                    subtitle="found at iter 15,234"
                    icon={Target}
                    color="green"
                    trend={{ direction: 'down', value: '97.4%', label: 'vs initial' }}
                  />
                  <StatCard
                    label="Current Cost"
                    value={mockProgress.currentCost.toLocaleString()}
                    icon={Activity}
                    color="blue"
                    isUpdating={true}
                  />
                  <StatCard
                    label="Temperature"
                    value={mockProgress.temperature.toExponential(2)}
                    icon={Thermometer}
                    color="amber"
                  />
                  <StatCard
                    label="Hard Violations"
                    value={mockProgress.hardViolations.toString()}
                    icon={AlertTriangle}
                    color="red"
                  />
                  <StatCard
                    label="Soft Violations"
                    value={mockProgress.softViolations.toString()}
                    icon={TrendingDown}
                    color="purple"
                  />
                  <StatCard
                    label="Tabu Hits"
                    value={mockProgress.tabuHits.toLocaleString()}
                    subtitle={`list size: ${mockProgress.tabuListSize}`}
                    icon={ListX}
                    color="cyan"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Charts Section */}
          <Tabs defaultValue="cost" className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1">
              <TabsTrigger value="cost" className="data-[state=active]:bg-card">
                <BarChart3 className="mr-2 h-4 w-4" />
                Cost Convergence
              </TabsTrigger>
              <TabsTrigger value="temperature" className="data-[state=active]:bg-card">
                <Flame className="mr-2 h-4 w-4" />
                Temperature
              </TabsTrigger>
              <TabsTrigger value="violations" className="data-[state=active]:bg-card">
                <AlertTriangle className="mr-2 h-4 w-4" />
                Violations
              </TabsTrigger>
              <TabsTrigger value="tabu" className="data-[state=active]:bg-card">
                <ListX className="mr-2 h-4 w-4" />
                Tabu Search
              </TabsTrigger>
            </TabsList>

            <TabsContent value="cost" className="mt-4">
              <ChartCard title="Cost Convergence" description="Current cost vs Best cost over iterations">
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <BarChart3 className="h-12 w-12 mb-2 opacity-20" />
                  <p>Cost convergence chart will be implemented here</p>
                </div>
              </ChartCard>
            </TabsContent>

            <TabsContent value="temperature" className="mt-4">
              <ChartCard title="Temperature Cooling" description="Simulated annealing temperature over time">
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <Flame className="h-12 w-12 mb-2 opacity-20" />
                  <p>Temperature chart will be implemented here</p>
                </div>
              </ChartCard>
            </TabsContent>

            <TabsContent value="violations" className="mt-4">
              <ChartCard title="Constraint Violations" description="Hard and soft violations over iterations">
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <AlertTriangle className="h-12 w-12 mb-2 opacity-20" />
                  <p>Violations chart will be implemented here</p>
                </div>
              </ChartCard>
            </TabsContent>

            <TabsContent value="tabu" className="mt-4">
              <ChartCard title="Tabu Search Metrics" description="Tabu hits and list size over time">
                <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                  <ListX className="h-12 w-12 mb-2 opacity-20" />
                  <p>Tabu search chart will be implemented here</p>
                </div>
              </ChartCard>
            </TabsContent>
          </Tabs>

          {/* Recent Events */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Recent Events
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  { event: 'Move accepted', iteration: 15432, cost: 2150, time: '2s ago' },
                  { event: 'Best solution updated', iteration: 15234, cost: 1250, time: '15s ago' },
                  { event: 'Reheating triggered', iteration: 15000, temperature: 5000, time: '45s ago' },
                  { event: 'Move rejected (tabu)', iteration: 14999, cost: 3200, time: '1m ago' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-xs">
                        Iter {item.iteration.toLocaleString()}
                      </Badge>
                      <span className="text-sm">{item.event}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      {'cost' in item && (
                        <span className="text-sm text-muted-foreground">Cost: {item.cost}</span>
                      )}
                      {'temperature' in item && (
                        <span className="text-sm text-muted-foreground">Temp: {item.temperature}</span>
                      )}
                      <span className="text-xs text-muted-foreground">{item.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}

// Helper Components
function StatCard({ 
  label, 
  value, 
  subtitle, 
  icon: Icon, 
  color,
  trend,
  isUpdating,
}: {
  label: string
  value: string
  subtitle?: string
  icon: React.ComponentType<{ className?: string }>
  color: 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'cyan'
  trend?: { direction: 'up' | 'down' | 'neutral'; value: string; label?: string }
  isUpdating?: boolean
}) {
  const colorClasses = {
    blue: 'bg-chart-1/10 text-chart-1 border-chart-1/20',
    green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    red: 'bg-destructive/10 text-destructive border-destructive/20',
    purple: 'bg-chart-3/10 text-chart-3 border-chart-3/20',
    cyan: 'bg-chart-5/10 text-chart-5 border-chart-5/20',
  }

  return (
    <div 
      className={`p-4 rounded-xl border ${colorClasses[color]} transition-all duration-200 hover:scale-[1.02] ${
        isUpdating ? 'animate-pulse' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
        <Icon className="h-4 w-4 opacity-60" />
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {subtitle && (
        <div className="text-xs text-muted-foreground mt-1">{subtitle}</div>
      )}
      {trend && (
        <div className={`text-xs mt-1 flex items-center gap-1 ${
          trend.direction === 'down' ? 'text-emerald-600 dark:text-emerald-400' : 
          trend.direction === 'up' ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'
        }`}>
          {trend.direction === 'down' && '↓'}
          {trend.direction === 'up' && '↑'}
          {trend.direction === 'neutral' && '→'}
          {trend.value}
          {trend.label && <span className="text-muted-foreground"> ({trend.label})</span>}
        </div>
      )}
    </div>
  )
}

function ChartCard({ 
  title, 
  description, 
  children 
}: { 
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
