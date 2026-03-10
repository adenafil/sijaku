import { createFileRoute, useParams, Link } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { 
  ArrowLeft, 
  Activity, 
  Target, 
  Thermometer, 
  AlertTriangle, 
  ListX,
  RotateCcw,
  BarChart3,
  Flame,
  TrendingDown,
  Clock,
  Wifi,
  WifiOff
} from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Alert, AlertDescription } from '@/components/ui/alert'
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

interface ChartDataPoint {
  iteration: number
  currentCost: number
  bestCost: number
  temperature: number
  hardViolations: number
  softViolations: number
  tabuHits: number
  tabuListSize: number
  isReheating: boolean
}

function OptimizationMonitorPage() {
  const { id } = useParams({ from: '/optimization/$id/monitor' })
  const [chartData, setChartData] = useState<ChartDataPoint[]>([])
  const [optimizationStatus, setOptimizationStatus] = useState<'RUNNING' | 'COMPLETED' | 'FAILED' | 'IDLE'>('IDLE')
  const [events, setEvents] = useState<Array<{ event: string; iteration: number; cost?: number; temperature?: number; time: string }>>([])
  const [isPolling, setIsPolling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Polling for real-time updates
  useEffect(() => {
    if (!id || optimizationStatus === 'COMPLETED' || optimizationStatus === 'FAILED') return;

    setIsPolling(true);
    setError(null);
    
    const pollProgress = async () => {
      try {
        const response = await fetch(
          `http://localhost:3000/optimization/${id}/progress`,
          {
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );
        
        if (!response.ok) {
          console.warn('[Monitor] Polling failed:', response.status);
          return;
        }
        
        const data = await response.json();
        
        // Update status
        if (data.status === 'RUNNING') {
          setOptimizationStatus('RUNNING');
        } else if (data.status === 'COMPLETED') {
          setOptimizationStatus('COMPLETED');
        } else if (data.status === 'FAILED') {
          setOptimizationStatus('FAILED');
        }
        
        // Add new data point to chart
        if (data.iteration > 0) {
          setChartData(prev => {
            const newPoint: ChartDataPoint = {
              iteration: data.iteration || 0,
              currentCost: data.cost || 0,
              bestCost: data.bestCost || 0,
              temperature: data.temperature || 0,
              hardViolations: data.hardViolations || 0,
              softViolations: data.softViolations || 0,
              tabuHits: data.tabuHits || 0,
              tabuListSize: data.tabuListSize || 0,
              isReheating: data.isReheating || false,
            }
            
            // Keep only last 1000 points for performance
            const newData = [...prev, newPoint]
            if (newData.length > 1000) {
              return newData.slice(-1000)
            }
            return newData
          });
        }
      } catch (err) {
        console.error('[Monitor] Polling error:', err);
        setError('Failed to fetch progress');
      }
    };

    // Poll every 1 second
    const interval = setInterval(pollProgress, 1000);
    
    // Initial poll
    pollProgress();
    
    return () => {
      setIsPolling(false);
      clearInterval(interval);
    };
  }, [id, optimizationStatus]);

  // Calculate stats from chart data
  const latestData = chartData[chartData.length - 1]
  const initialData = chartData[0]
  
  const progress = latestData && initialData
    ? {
        currentIteration: latestData.iteration,
        maxIterations: 20000, // This should come from optimization config
        percentage: Math.min((latestData.iteration / 20000) * 100, 100),
        currentCost: latestData.currentCost,
        bestCost: latestData.bestCost,
        temperature: latestData.temperature,
        hardViolations: latestData.hardViolations,
        softViolations: latestData.softViolations,
        tabuHits: latestData.tabuHits,
        tabuListSize: latestData.tabuListSize,
      }
    : null

  const improvement = initialData && latestData
    ? ((initialData.currentCost - latestData.bestCost) / initialData.currentCost * 100).toFixed(1)
    : '0'

  const isRunning = optimizationStatus === 'RUNNING'

  // Connection status indicator
  const getConnectionStatus = () => {
    if (error) return { icon: WifiOff, color: 'text-destructive', text: 'Error' }
    if (isPolling) return { icon: Wifi, color: 'text-blue-500', text: 'Polling' }
    return { icon: WifiOff, color: 'text-muted-foreground', text: 'Stopped' }
  }

  const connectionStatus = getConnectionStatus()
  const ConnectionIcon = connectionStatus.icon

  return (
    <>
      <DashboardHeader
        title="Optimization Monitor"
        description="Real-time monitoring of optimization progress"
      />
      <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">
          {/* Connection Status Alert */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Back Navigation */}
          <div className="flex items-center justify-between">
            <Link 
              to="/optimization/$id" 
              params={{ id }}
              className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Optimization Details
            </Link>
            
            <div className="flex items-center gap-2 text-sm">
              <ConnectionIcon className={`h-4 w-4 ${connectionStatus.color}`} />
              <span className={connectionStatus.color}>{connectionStatus.text}</span>
            </div>
          </div>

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
                  <Badge 
                    variant="outline" 
                    className={`
                      ${isRunning ? 'animate-pulse bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30' : ''}
                      ${optimizationStatus === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' : ''}
                      ${optimizationStatus === 'FAILED' ? 'bg-destructive/10 text-destructive border-destructive/20' : ''}
                    `}
                  >
                    {isRunning && <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />}
                    {optimizationStatus}
                  </Badge>                  
                  {isRunning && (
                    <Button variant="outline" size="sm">
                      <RotateCcw className="mr-2 size-4" />
                      Reset
                    </Button>
                  )}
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
                      {progress 
                        ? `${progress.currentIteration.toLocaleString()} / ${progress.maxIterations.toLocaleString()}`
                        : 'Loading...'
                      }
                    </span>
                  </div>                  
                  <Progress 
                    value={progress?.percentage || 0} 
                    className="h-3" 
                  />
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{progress?.percentage.toFixed(1) || 0}% Complete</span>
                    <span>ETA: ~5 minutes remaining</span>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  <StatCard
                    title="Best Cost"
                    value={progress?.bestCost.toLocaleString() || 'N/A'}
                    subtitle={progress ? `found at iter ${progress.currentIteration}` : undefined}
                    icon={<Target className="h-5 w-5" />}
                    color="green"
                    trend={progress ? { direction: 'down', value: `${improvement}%`, label: 'vs initial' } : undefined}
                  />
                  <StatCard
                    title="Current Cost"
                    value={progress?.currentCost.toLocaleString() || 'N/A'}
                    icon={<Activity className="h-5 w-5" />}
                    color="blue"
                    isUpdating={isRunning}
                  />
                  <StatCard
                    title="Temperature"
                    value={progress ? progress.temperature.toExponential(2) : 'N/A'}
                    icon={<Thermometer className="h-5 w-5" />}
                    color="amber"
                  />
                  <StatCard
                    title="Hard Violations"
                    value={progress?.hardViolations ?? 'N/A'}
                    icon={<AlertTriangle className="h-5 w-5" />}
                    color="red"
                  />
                  <StatCard
                    title="Soft Violations"
                    value={progress?.softViolations ?? 'N/A'}
                    icon={<TrendingDown className="h-5 w-5" />}
                    color="purple"
                  />
                  <StatCard
                    title="Tabu Hits"
                    value={progress ? progress.tabuHits.toLocaleString() : 'N/A'}
                    subtitle={progress ? `list size: ${progress.tabuListSize}` : undefined}
                    icon={<ListX className="h-5 w-5" />}
                    color="cyan"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Charts Section */}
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
                data={chartData.map(d => ({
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
                data={chartData.map(d => ({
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
                data={chartData.map(d => ({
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
                data={chartData.map(d => ({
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
                {events.length > 0 ? (
                  events.map((item, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b last:border-0">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="text-xs">
                          Iter {item.iteration.toLocaleString()}
                        </Badge>
                        <span className="text-sm">{item.event}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        {item.cost && (
                          <span className="text-sm text-muted-foreground">Cost: {item.cost}</span>
                        )}
                        {item.temperature && (
                          <span className="text-sm text-muted-foreground">Temp: {item.temperature}</span>
                        )}
                        <span className="text-xs text-muted-foreground">{item.time}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    No events yet. Waiting for optimization to start...
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
