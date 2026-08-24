import { useEffect, useState } from 'react'
import {
  Activity,
  Target,
  Thermometer,
  AlertTriangle,
  ShieldAlert,
  Gauge,
  TrendingDown,
  Zap,
  Pause,
  LineChart,
  Hash,
  Flame,
  RotateCcw,
  Clock,
  CheckCircle2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { Link } from '@tanstack/react-router'

// Types
interface OptimizationRealtimeData {
  optimizationId: string
  iteration: number
  currentCost: number
  bestCost: number
  temperature: number
  hardViolations: number
  softViolations: number
  tabuHits: number
  tabuSize: number
  progress: number
  initialCost: number
  improvement: number
  timestamp: number
  acceptedMoves: number
  rejectedMoves: number
  totalReheats: number
  convergenceIteration: number
  stagnationCount: number
  phase: string
}

interface ActiveOptimizationCardProps {
  data: OptimizationRealtimeData
  maxIterations?: number
  onStop?: () => void
  isStopping?: boolean
}

// Animated counter hook
function useAnimatedValue(target: number, duration: number = 500) {
  const [value, setValue] = useState(target)
  const [displayValue, setDisplayValue] = useState(target)

  useEffect(() => {
    const startValue = value
    const diff = target - startValue
    const startTime = Date.now()

    const animate = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      const easeOutQuart = 1 - Math.pow(1 - progress, 4)
      const current = startValue + diff * easeOutQuart

      setDisplayValue(current)

      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        setValue(target)
      }
    }

    requestAnimationFrame(animate)
  }, [target, duration])

  return displayValue
}

// Format numbers for display
function formatNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`
  if (num >= 1_000) return num.toLocaleString()
  return num.toFixed(2)
}

function formatScientific(num: number): string {
  if (num >= 10000) return num.toExponential(2)
  return num.toFixed(2)
}

// Main component
export function ActiveOptimizationCard({
  data,
  maxIterations = 20000,
  onStop,
  isStopping = false,
}: ActiveOptimizationCardProps) {
  const animatedProgress = useAnimatedValue(data.progress, 800)
  const animatedBestCost = useAnimatedValue(data.bestCost, 600)

  return (
    <Card className="relative overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-muted/30 shadow-lg">
      {/* Header with status */}
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Activity className="h-5 w-5 text-primary" />
              <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
              </span>
            </div>
            <div className="min-w-0">
              <CardTitle className="text-base font-semibold">Active Optimization</CardTitle>
              <CardDescription className="flex items-center gap-2 text-xs">
                <span className="font-mono">{data.optimizationId.slice(0, 12)}...</span>
                <Badge variant="secondary" className="h-5 px-1.5 text-[10px] capitalize">
                  {data.phase}
                </Badge>
              </CardDescription>
            </div>
          </div>
           <div className="flex flex-wrap items-center gap-2">
            <Link to="/optimization/monitor/$id" params={{ id: data.optimizationId }}>
              <Button variant="outline" size="sm" className="h-8 gap-1.5">
                <LineChart className="h-3.5 w-3.5" />
                Monitor
              </Button>
            </Link>
            <Button
              variant="destructive"
              size="sm"
              onClick={onStop}
              disabled={isStopping}
              className="h-8 gap-1.5"
            >
              {isStopping ? (
                <RotateCcw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
              {isStopping ? 'Stopping...' : 'Stop'}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-0">
        {/* Progress Section */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Hash className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">
                Iteration <span className="font-medium text-foreground">{data.iteration.toLocaleString()}</span>
                <span className="text-muted-foreground"> / {maxIterations.toLocaleString()}</span>
              </span>
            </div>
            <span className="font-semibold text-primary">{animatedProgress.toFixed(1)}%</span>
          </div>
          <Progress value={animatedProgress} className="h-2" />
        </div>

        <Separator className="bg-border/50" />

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Best Cost */}
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Target className="h-3.5 w-3.5" />
              Best Cost
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-lg font-bold tracking-tight">
                {formatNumber(animatedBestCost)}
              </span>
              {data.improvement > 0 && (
                <span className="flex items-center text-xs font-medium text-green-600">
                  <TrendingDown className="h-3 w-3" />
                  {data.improvement.toFixed(1)}%
                </span>
              )}
            </div>
            <div className="text-[10px] text-muted-foreground">
              From {formatNumber(data.initialCost)}
            </div>
          </div>

          {/* Current Cost */}
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Gauge className="h-3.5 w-3.5" />
              Current Cost
            </div>
            <div className="mt-1 text-lg font-bold tracking-tight">
              {formatNumber(data.currentCost)}
            </div>
            <div className="text-[10px] text-muted-foreground">
              Delta: {Math.abs(data.currentCost - data.bestCost).toFixed(2)}
            </div>
          </div>

          {/* Temperature */}
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Thermometer className="h-3.5 w-3.5" />
              Temperature
            </div>
            <div className="mt-1 text-lg font-bold tracking-tight">
              {formatScientific(data.temperature)}
            </div>
            <div className="text-[10px] text-muted-foreground">
              Simulated Annealing
            </div>
          </div>

          {/* Reheats */}
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Flame className="h-3.5 w-3.5" />
              Reheats
            </div>
            <div className="mt-1 text-lg font-bold tracking-tight">
              {data.totalReheats}
            </div>
            <div className="text-[10px] text-muted-foreground">
              Escaping local minima
            </div>
          </div>
        </div>

        {/* Violations & Stats Row */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Hard Violations */}
          <div className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${
            data.hardViolations === 0
              ? 'border-green-500/30 bg-green-500/10'
              : 'border-red-500/30 bg-red-500/10'
          }`}>
            {data.hardViolations === 0 ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-red-600" />
            )}
            <div className="flex items-baseline gap-1">
              <span className={`text-sm font-semibold ${
                data.hardViolations === 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {data.hardViolations}
              </span>
              <span className="text-xs text-muted-foreground">Hard</span>
            </div>
          </div>

          {/* Soft Violations */}
          <div className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-semibold text-amber-600">{data.softViolations}</span>
              <span className="text-xs text-muted-foreground">Soft</span>
            </div>
          </div>

          <Separator orientation="vertical" className="h-6 hidden sm:block" />

          {/* Tabu Stats */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Zap className="h-3.5 w-3.5" />
              <span>Tabu Hits: <span className="font-medium text-foreground">{data.tabuHits}</span></span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              <span>Stagnation: <span className="font-medium text-foreground">{data.stagnationCount}</span></span>
            </div>
          </div>

          {/* Accepted/Rejected */}
          <div className="ml-auto flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              <span className="text-muted-foreground">Accepted: <span className="font-medium text-foreground">{data.acceptedMoves.toLocaleString()}</span></span>
            </div>
            <div className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-muted-foreground" />
              <span className="text-muted-foreground">Rejected: <span className="font-medium text-foreground">{data.rejectedMoves.toLocaleString()}</span></span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// Compact version for list views
export function ActiveOptimizationCardCompact({
  data,
  maxIterations = 20000,
  onStop,
  isStopping = false,
}: ActiveOptimizationCardProps) {
  const animatedProgress = useAnimatedValue(data.progress, 500)

  return (
    <Card className="overflow-hidden border-primary/20">
      <CardContent className="p-4">
        <div className="flex items-center gap-4">
          {/* Progress Circle */}
          <div className="relative flex h-14 w-14 flex-shrink-0 items-center justify-center">
            <svg className="h-14 w-14 -rotate-90" viewBox="0 0 36 36">
              <path
                className="text-muted"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                className="text-primary transition-all duration-500"
                strokeDasharray={`${animatedProgress}, 100`}
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute text-xs font-bold">{Math.round(animatedProgress)}%</span>
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">Active Optimization</h3>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span>
                Iter {data.iteration.toLocaleString()} / {maxIterations.toLocaleString()}
              </span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline">Best: {formatNumber(data.bestCost)}</span>
            </div>
          </div>

          {/* Quick Stats */}
          <div className="hidden sm:flex items-center gap-4 text-sm">
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Hard V.</div>
              <div className={`font-semibold ${data.hardViolations === 0 ? 'text-green-600' : 'text-red-600'}`}>
                {data.hardViolations}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Soft V.</div>
              <div className="font-semibold text-amber-600">{data.softViolations}</div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Link to="/optimization/monitor/$id" params={{ id: data.optimizationId }}>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <LineChart className="h-4 w-4" />
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={onStop}
              disabled={isStopping}
              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Pause className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default ActiveOptimizationCard
