import { Activity, Clock, Cpu, HardDrive, Zap, TrendingUp, Calendar } from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useWebSocketSystemMetrics,
  useWebSocketPerformanceMetrics,
} from '@/integrations/websocket/monitor.hooks'
import { useOptimizationHistory } from '@/integrations/api/monitor/monitor.hooks'

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`
  } else {
    return `${minutes}m`
  }
}

function formatDate(dateStr: string | Date): string {
  const date = new Date(dateStr)
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function MonitorPage() {
  const { metrics: systemMetrics, isConnected: systemConnected } = useWebSocketSystemMetrics()
  const { metrics: performanceMetrics, isConnected: performanceConnected } = useWebSocketPerformanceMetrics()
  const { data: optimizationHistory, isLoading: historyLoading } = useOptimizationHistory()
  const systemLoading = !systemConnected && !systemMetrics
  const performanceLoading = !performanceConnected && !performanceMetrics

  return (
    <>
        <DashboardHeader
          title="Monitor"
          description="System performance and optimization monitoring"
        />
        <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">
            {/* Connection Status */}
            <div className="flex items-center justify-end gap-2">
              <div className={`w-2 h-2 rounded-full ${systemConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="text-xs text-muted-foreground">
                {systemConnected ? 'Real-time' : 'Disconnected'}
              </span>
            </div>

            {/* System Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card className="group border-border/60 hover:border-primary/30 transition-all duration-300">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    CPU Usage
                  </CardTitle>
                  <div className="p-2 rounded-lg bg-chart-1/10 border border-chart-1/20">
                    <Cpu className="size-4 text-chart-1" />
                  </div>
                </CardHeader>
                <CardContent>
                  {systemLoading ? (
                    <Skeleton className="h-8 w-16" />
                  ) : (
                    <div className="text-2xl font-bold text-foreground">{systemMetrics?.cpuUsage ?? 0}%</div>
                  )}
                  <Progress value={systemMetrics?.cpuUsage ?? 0} className="mt-3 h-2" />
                  <p className="mt-2 text-xs text-muted-foreground">{systemMetrics?.cpuUsage && systemMetrics.cpuUsage < 50 ? 'Normal usage' : 'High usage'}</p>
                </CardContent>
              </Card>

              <Card className="group border-border/60 hover:border-primary/30 transition-all duration-300">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Memory
                  </CardTitle>
                  <div className="p-2 rounded-lg bg-chart-2/10 border border-chart-2/20">
                    <HardDrive className="size-4 text-chart-2" />
                  </div>
                </CardHeader>
                <CardContent>
                  {systemLoading ? (
                    <Skeleton className="h-8 w-20" />
                  ) : (
                    <div className="text-2xl font-bold text-foreground">
                      {systemMetrics?.memory?.usedMB?.toLocaleString() ?? 0} MB
                    </div>
                  )}
                  <Progress value={systemMetrics?.memory?.percentage ?? 0} className="mt-3 h-2" />
                  <p className="mt-2 text-xs text-muted-foreground">
                    {systemMetrics?.memory?.percentage ?? 0}% of {systemMetrics?.memory?.totalMB?.toLocaleString() ?? 0} MB
                  </p>
                </CardContent>
              </Card>

              <Card className="group border-border/60 hover:border-primary/30 transition-all duration-300">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Uptime
                  </CardTitle>
                  <div className="p-2 rounded-lg bg-chart-3/10 border border-chart-3/20">
                    <Clock className="size-4 text-chart-3" />
                  </div>
                </CardHeader>
                <CardContent>
                  {systemLoading ? (
                    <Skeleton className="h-8 w-24" />
                  ) : (
                    <div className="text-2xl font-bold text-foreground">
                      {formatUptime(systemMetrics?.uptime ?? 0)}
                    </div>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">Since last restart</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Running</span>
                  </div>
                </CardContent>
              </Card>

              <Card className="group border-border/60 hover:border-primary/30 transition-all duration-300">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Status
                  </CardTitle>
                  <div className={`p-2 rounded-lg ${
                    systemMetrics?.status === 'healthy'
                      ? 'bg-emerald-500/10 border border-emerald-500/20'
                      : systemMetrics?.status === 'degraded'
                        ? 'bg-amber-500/10 border border-amber-500/20'
                        : 'bg-red-500/10 border border-red-500/20'
                  }`}>
                    <Activity className={`size-4 ${
                      systemMetrics?.status === 'healthy'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : systemMetrics?.status === 'degraded'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-red-600 dark:text-red-400'
                    }`} />
                  </div>
                </CardHeader>
                <CardContent>
                  {systemLoading ? (
                    <Skeleton className="h-8 w-24" />
                  ) : (
                    <div className={`text-2xl font-bold ${
                      systemMetrics?.status === 'healthy'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : systemMetrics?.status === 'degraded'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-red-600 dark:text-red-400'
                    }`}>
                      {systemMetrics?.status ? systemMetrics.status.charAt(0).toUpperCase() + systemMetrics.status.slice(1) : 'Unknown'}
                    </div>
                  )}
                  <p className="mt-3 text-xs text-muted-foreground">
                    {systemMetrics?.status === 'healthy' ? 'All systems operational' : 
                     systemMetrics?.status === 'degraded' ? 'Some issues detected' : 'System down'}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="outline" className={`text-xs ${
                      systemMetrics?.status === 'healthy'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                        : systemMetrics?.status === 'degraded'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                          : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                    }`}>
                      {systemMetrics?.status === 'healthy' ? 'Online' : 
                       systemMetrics?.status === 'degraded' ? 'Warning' : 'Offline'}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Performance Metrics */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="border-border/60 shadow-sm">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-chart-4/10 border border-chart-4/20">
                      <Zap className="h-5 w-5 text-chart-4" />
                    </div>
                    <div>
                      <CardTitle>Performance Metrics</CardTitle>
                      <p className="text-sm text-muted-foreground">System performance over time</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {performanceLoading ? (
                      <div className="space-y-4">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="space-y-2">
                            <div className="flex items-center justify-between">
                              <Skeleton className="h-4 w-32" />
                              <Skeleton className="h-4 w-16" />
                            </div>
                            <Skeleton className="h-2 w-full" />
                          </div>
                        ))}
                      </div>
                    ) : (
                      [
                        { label: 'Average Response Time', value: performanceMetrics?.averageResponseTime ?? 0, unit: 'ms', color: 'bg-chart-1', max: 200 },
                        { label: 'Database Queries/sec', value: performanceMetrics?.databaseQueriesPerSecond ?? 0, unit: 'qps', color: 'bg-chart-2', max: 500 },
                        { label: 'Active Connections', value: performanceMetrics?.activeConnections ?? 0, unit: 'users', color: 'bg-chart-3', max: 50 },
                      ].map((metric) => (
                        <div key={metric.label} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">{metric.label}</span>
                            <span className="text-sm font-medium text-foreground">
                              {metric.value} {metric.unit}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div 
                              className={`h-full rounded-full ${metric.color} transition-all duration-500`}
                              style={{ width: `${Math.min((metric.value / metric.max) * 100, 100)}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Optimization History */}
              <Card className="border-border/60 shadow-sm">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-chart-5/10 border border-chart-5/20">
                      <TrendingUp className="h-5 w-5 text-chart-5" />
                    </div>
                    <div>
                      <CardTitle>Optimization History</CardTitle>
                      <p className="text-sm text-muted-foreground">Recent optimization runs</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {historyLoading ? (
                      <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="flex items-center justify-between rounded-xl border border-border/60 bg-card p-4">
                            <div className="flex items-center gap-4">
                              <Skeleton className="h-8 w-8 rounded-lg" />
                              <div className="space-y-2">
                                <Skeleton className="h-4 w-32" />
                                <Skeleton className="h-3 w-24" />
                              </div>
                            </div>
                            <div className="text-right space-y-2">
                              <Skeleton className="h-6 w-12" />
                              <Skeleton className="h-3 w-16" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : optimizationHistory?.runs && optimizationHistory.runs.length > 0 ? (
                      optimizationHistory.runs.map((run) => (
                        <div
                          key={run.id}
                          className="flex items-center justify-between rounded-xl border border-border/60 bg-card p-4 hover:border-primary/30 hover:shadow-sm transition-all duration-200"
                        >
                          <div className="flex items-center gap-4">
                            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              <Calendar className="size-4" />
                            </div>
                            <div className="space-y-1">
                              <div className="text-sm font-medium text-foreground">{run.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {formatDate(run.createdAt)} • {run.iterations.toLocaleString()} iterations • {run.duration}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className={`text-lg font-bold ${
                              run.fitnessScore < 100
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : run.fitnessScore < 500
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}>
                              {run.fitnessScore}
                            </div>
                            <div className="text-xs text-muted-foreground">Fitness</div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-muted-foreground">
                        No optimization history available
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
    </>
  )
}