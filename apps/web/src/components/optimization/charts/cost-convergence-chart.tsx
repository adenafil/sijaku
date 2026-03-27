'use client'

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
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

const chartConfig = {
  currentCost: {
    label: 'Current Cost',
    color: 'var(--color-chart-2)',
  },
  bestCost: {
    label: 'Best Cost',
    color: 'var(--color-chart-1)',
  },
  targetCost: {
    label: 'Target Cost',
    color: 'var(--color-chart-5)',
  },
} satisfies ChartConfig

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
    <Card className="w-full overflow-hidden border-border/70">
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
              <div className="text-2xl font-bold text-chart-1">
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
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <LineChart
              data={decimatedData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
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
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(label) => `Iteration ${label}`}
                    formatter={(value, name) => [Number(value).toLocaleString(), name]}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                type="monotone"
                dataKey="currentCost"
                name="Current Cost"
                stroke="var(--color-chart-2)"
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
                  stroke="var(--color-chart-1)"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={!isLive}
                  animationDuration={500}
                />
              )}
              {targetCost && (
                <ReferenceLine
                  y={targetCost}
                  stroke="var(--color-chart-5)"
                  strokeDasharray="5 5"
                  label={{ value: 'Target', position: 'right', fontSize: 10 }}
                />
              )}
            </LineChart>
        </ChartContainer>

        {targetCost && (
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <div className="h-0.5 w-4 bg-chart-5" />
            <span>Target reference line</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
