'use client'

import {
  AreaChart,
  Area,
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

interface TemperatureDataPoint {
  iteration: number
  temperature: number
  isReheating?: boolean
}

interface TemperatureChartProps {
  data: TemperatureDataPoint[]
  maxPoints?: number
  isLive?: boolean
}

const chartConfig = {
  temperature: {
    label: 'Temperature',
    color: 'var(--color-chart-4)',
  },
  reheating: {
    label: 'Reheating Event',
    color: 'var(--color-chart-5)',
  },
} satisfies ChartConfig

export function TemperatureChart({
  data,
  maxPoints = 500,
  isLive = false,
}: TemperatureChartProps) {
  const { data: decimatedData, isDecimated, compressionRatio } = useChartData(data, {
    maxPoints,
    algorithm: 'lttb',
    useSlidingWindow: isLive,
    windowSize: 1000,
  })

  // Find reheating events
  const reheatingEvents = data.filter(d => d.isReheating)
  const hasReheating = reheatingEvents.length > 0

  // Get latest temperature
  const latest = data[data.length - 1]

  return (
    <Card className="w-full overflow-hidden border-border/70">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Temperature Cooling</CardTitle>
            <CardDescription>
              Simulated annealing temperature over time
              {isDecimated && (
                <Badge variant="outline" className="ml-2 text-xs">
                  {compressionRatio} compressed
                </Badge>
              )}
            </CardDescription>
          </div>
          {latest && (
            <div className="text-right">
              <div className="text-2xl font-bold text-chart-4">
                {latest.temperature.toExponential(2)}
              </div>
              <div className="text-xs text-muted-foreground">Current Temperature</div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <AreaChart
              data={decimatedData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <defs>
                <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-chart-4)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--color-chart-4)" stopOpacity={0} />
                </linearGradient>
              </defs>
              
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
                tickFormatter={(value) => value.toExponential(1)}
                label={{ value: 'Temperature', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(label) => `Iteration ${label}`}
                    formatter={(value, name) => [Number(value).toExponential(2), name]}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              
              <Area
                type="monotone"
                dataKey="temperature"
                name="Temperature"
                stroke="var(--color-chart-4)"
                strokeWidth={2}
                fill="url(#tempGradient)"
                isAnimationActive={!isLive}
                animationDuration={500}
              />
              
              {/* Reheating event markers */}
              {hasReheating && reheatingEvents.slice(0, 5).map((event, idx) => (
                <ReferenceLine
                  key={idx}
                  x={event.iteration}
                  stroke="var(--color-chart-5)"
                  strokeDasharray="3 3"
                  label={{ value: 'R', position: 'top', fontSize: 10, fill: 'var(--color-chart-5)' }}
                />
              ))}
            </AreaChart>
        </ChartContainer>
        
        {hasReheating && (
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <div className="h-0.5 w-4 bg-chart-5" />
            <span>R markers indicate reheating events</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
