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
import { StatCard } from '@/components/optimization/stats-card'
import {
  CostConvergenceChart,
  TemperatureChart,
  ViolationsChart,
  TabuListChart,
} from '@/components/optimization/charts'

export const Route = createFileRoute('/optimization/$id/monitor')({
  component: OptimizationMonitorPage,
})

// Mock data for demonstration - In production, this would come from WebSocket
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

// Generate realistic mock chart data (200 iterations)
const mockChartData = Array.from({ length: 200 }, (_, i) => {
  const progress = i / 199 // 0 to 1
  const iteration = Math.floor(progress * 15432)
  
  // Cost decreases exponentially
  const baseCost = 48500
  const currentCost = baseCost * Math.exp(-progress * 5) + 1000 + Math.random() * 300
  const bestCost = baseCost * Math.exp(-progress * 5.5) + 1000
  
  // Temperature cools with possible reheating
  let temperature = 100000 * Math.pow(0.9995, iteration)
  // Add reheating spikes at certain points
  if (i === 100 || i === 150) {
    temperature *= 5
  }
  
  // Violations decrease over time
  const hardViolations = Math.max(0, Math.floor(15 - progress * 20))
  const softViolations = Math.max(8, Math.floor(89 - progress * 60))
  
  // Tabu hits accumulate
  const tabuHits = Math.floor(iteration * 0.15)
  const tabuListSize = Math.min(50, 10 + Math.floor(progress * 40))
  
  return {
    iteration,
    currentCost: Math.round(currentCost),
    bestCost: Math.round(bestCost),
    temperature: Math.round(temperature),
    hardViolations,
    softViolations,
    tabuHits,
    tabuListSize,
    isReheating: i === 100 || i === 150,
  }
})

function OptimizationMonitorPage() {
  const { id } = useParams({ from: '/optimization/$id/monitor' })
  const isRunning = true // TODO: Check actual status from WebSocket
  
  // Calculate improvement from initial cost
  const initialCost = mockChartData[0]?.currentCost || 0
  const improvement = initialCost > 0 
    ? ((initialCost - mockProgress.bestCost) / initialCost * 100).toFixed(1)
    : '0'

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

                {/* Stats Grid - Using new StatCard component */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <StatCard
                    title="Best Cost"
                    value={mockProgress.bestCost.toLocaleString()}
                    subtitle={`found at iter 15,234`}
                    icon={<Target className="h-5 w-5" />}
                    color="green"
                    trend={{ direction: 'down', value: `${improvement}%`, label: 'vs initial' }}
                  />
                  <StatCard
                    title="Current Cost"
                    value={mockProgress.currentCost.toLocaleString()}
                    icon={<Activity className="h-5 w-5" />}
                    color="blue"
                    isUpdating={isRunning}
                  />
                  <StatCard
                    title="Temperature"
                    value={mockProgress.temperature.toExponential(2)}
                    icon={<Thermometer className="h-5 w-5" />}
                    color="amber"
                  />
                  <StatCard
                    title="Hard Violations"
                    value={mockProgress.hardViolations}
                    icon={<AlertTriangle className="h-5 w-5" />}
                    color="red"
                  />
                  <StatCard
                    title="Soft Violations"
                    value={mockProgress.softViolations}
                    icon={<TrendingDown className="h-5 w-5" />}
                    color="purple"
                  />
                  <StatCard
                    title="Tabu Hits"
                    value={mockProgress.tabuHits.toLocaleString()}
                    subtitle={`list size: ${mockProgress.tabuListSize}`}
                    icon={<ListX className="h-5 w-5" />}
                    color="cyan"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Charts Section - Using actual chart components */}
          <Tabs defaultValue="cost" className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-muted/50 p-1">
              <TabsTrigger value="cost" className="data-[state=active]:bg-card gap-2">
                <BarChart3 className="h-4 w-4 hidden sm:block" />
                Cost Convergence
              </TabsTrigger>
              <TabsTrigger value="temperature" className="data-[state=active]:bg-card gap-2">
                <Flame className="h-4 w-4 hidden sm:block" />
                Temperature
              </TabsTrigger>
              <TabsTrigger value="violations" className="data-[state=active]:bg-card gap-2">
                <AlertTriangle className="h-4 w-4 hidden sm:block" />
                Violations
              </TabsTrigger>
              <TabsTrigger value="tabu" className="data-[state=active]:bg-card gap-2">
                <ListX className="h-4 w-4 hidden sm:block" />
                Tabu Search
              </TabsTrigger>
            </TabsList>

            <TabsContent value="cost" className="mt-4">
              <CostConvergenceChart
                data={mockChartData.map(d => ({
                  iteration: d.iteration,
                  currentCost: d.currentCost,
                  bestCost: d.bestCost,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>

            <TabsContent value="temperature" className="mt-4">
              <TemperatureChart
                data={mockChartData.map(d => ({
                  iteration: d.iteration,
                  temperature: d.temperature,
                  isReheating: d.isReheating,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>

            <TabsContent value="violations" className="mt-4">
              <ViolationsChart
                data={mockChartData.map(d => ({
                  iteration: d.iteration,
                  hardViolations: d.hardViolations,
                  softViolations: d.softViolations,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
            </TabsContent>

            <TabsContent value="tabu" className="mt-4">
              <TabuListChart
                data={mockChartData.map(d => ({
                  iteration: d.iteration,
                  tabuHits: d.tabuHits,
                  tabuListSize: d.tabuListSize,
                }))}
                maxPoints={500}
                isLive={isRunning}
              />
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
