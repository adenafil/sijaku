'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useChartData } from '@/hooks/useChartData'
import { formatIteration } from '@/lib/charts/decimation'

interface CostDataPoint {
  iteration: number
  currentCost: number
  bestCost: number
}

interface CostConvergenceChartProps {
  data: CostDataPoint[]
  maxPoints?: number
  showBestCostLine?: boolean
  isLive?: boolean
  targetCost?: number
}

export function CostConvergenceChart({
  data,
  maxPoints = 500,
  showBestCostLine = true,
  isLive = false,
  targetCost,
}: CostConvergenceChartProps) {
  const { data: decimatedData, isDecimated, compressionRatio } = useChartData(data, {
    maxPoints,
    algorithm: 'lttb',
    useSlidingWindow: isLive,
    windowSize: 1000,
  })

  // Calculate domain for Y-axis (add some padding)
  const costs = data.flatMap(d => [d.currentCost, d.bestCost]).filter(c => typeof c === 'number' && isFinite(c) && c > 0)
  const minCost = costs.length > 0 ? Math.min(...costs) * 0.9 : 0
  const maxCost = costs.length > 0 ? Math.max(...costs) * 1.1 : 1

  // Get latest values
  const latest = data[data.length - 1]
  const latestBestCost = latest?.bestCost
  const hasValidBestCost = typeof latestBestCost === 'number' && isFinite(latestBestCost)
  const improvement = hasValidBestCost && data[0]?.currentCost
    ? ((data[0].currentCost - latestBestCost) / data[0].currentCost * 100).toFixed(1)
    : '0'

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Cost Convergence</CardTitle>
            <CardDescription>
              Current cost vs Best cost over iterations
              {isDecimated && (
                <Badge variant="outline" className="ml-2 text-xs">
                  {compressionRatio} compressed
                </Badge>
              )}
            </CardDescription>
          </div>
          {hasValidBestCost && (
            <div className="text-right">
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {latestBestCost.toLocaleString()}
              </div>
              <div className="text-xs text-muted-foreground">
                ↓ {improvement}% from start
              </div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={decimatedData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="iteration"
                tickFormatter={formatIteration}
                type="number"
                scale="linear"
                domain={['dataMin', 'dataMax']}
                tick={{ fontSize: 11 }}
                label={{ value: 'Iteration', position: 'bottom', fontSize: 12 }}
              />
              <YAxis
                tick={{ fontSize: 11 }}
                domain={[minCost, maxCost]}
                tickFormatter={(value) => value.toExponential(1)}
                label={{ value: 'Cost', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
                        <p className="text-sm font-medium mb-1">Iteration {label}</p>
                        {payload.map((entry, index) => (
                          <p key={index} className="text-xs" style={{ color: entry.color }}>
                            {entry.name}: {Number(entry.value).toLocaleString()}
                          </p>
                        ))}
                      </div>
                    )
                  }
                  return null
                }}
              />
              <Line
                type="monotone"
                dataKey="currentCost"
                name="Current Cost"
                stroke="#3b82f6"
                strokeWidth={1.5}
                dot={false}
                isAnimationActive={!isLive}
                animationDuration={500}
              />
              {showBestCostLine && (
                <Line
                  type="monotone"
                  dataKey="bestCost"
                  name="Best Cost"
                  stroke="#22c55e"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={!isLive}
                  animationDuration={500}
                />
              )}
              {targetCost && (
                <ReferenceLine
                  y={targetCost}
                  stroke="#ef4444"
                  strokeDasharray="5 5"
                  label={{ value: 'Target', position: 'right', fontSize: 10 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-blue-500" />
            <span className="text-xs text-muted-foreground">Current Cost</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500" />
            <span className="text-xs text-muted-foreground">Best Cost</span>
          </div>
          {targetCost && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <span className="text-xs text-muted-foreground">Target</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
