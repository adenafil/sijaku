'use client'

import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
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

interface TabuDataPoint {
  iteration: number
  tabuHits: number
  tabuListSize: number
}

interface TabuListChartProps {
  data: TabuDataPoint[]
  maxPoints?: number
  isLive?: boolean
}

const chartConfig = {
  tabuHits: {
    label: 'Tabu Rejections',
    color: 'var(--color-chart-5)',
  },
  tabuListSize: {
    label: 'Tabu List Size',
    color: 'var(--color-chart-3)',
  },
} satisfies ChartConfig

export function TabuListChart({
  data,
  maxPoints = 500,
  isLive = false,
}: TabuListChartProps) {
  const { data: decimatedData, isDecimated, compressionRatio } = useChartData(data, {
    maxPoints,
    algorithm: 'step',
    useSlidingWindow: isLive,
    windowSize: 1000,
  })

  // Get latest values
  const latest = data[data.length - 1]
  return (
    <Card className="w-full overflow-hidden border-border/70">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Tabu Search Metrics</CardTitle>
            <CardDescription>
              {/* v2.4.0: tabuHits counts rejections, tabuListSize is current list size */}
              Tabu rejections and list size over iterations
              {isDecimated && (
                <Badge variant="outline" className="ml-2 text-xs">
                  {compressionRatio} compressed
                </Badge>
              )}
            </CardDescription>
          </div>
          {latest && (
            <div className="text-right">
              <div className="flex items-center gap-3">
                <div>
                  <div className="text-xl font-bold text-chart-3">
                    {latest.tabuListSize}
                  </div>
                  <div className="text-xs text-muted-foreground">Tabu List Size</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <ComposedChart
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
                yAxisId="left"
                tick={{ fontSize: 11 }}
                allowDecimals={false}
                label={{ value: 'Tabu Rejections', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11 }}
                allowDecimals={false}
                label={{ value: 'Tabu List Size', angle: 90, position: 'insideRight', fontSize: 12 }}
              />
              
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(label) => `Iteration ${label}`}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              
              <Bar
                yAxisId="left"
                dataKey="tabuHits"
                name="Tabu Rejections"
                fill="var(--color-chart-5)"
                radius={[2, 2, 0, 0]}
                opacity={0.7}
                isAnimationActive={!isLive}
                animationDuration={500}
              />
              
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="tabuListSize"
                name="Tabu List Size"
                stroke="var(--color-chart-3)"
                strokeWidth={2}
                dot={false}
                isAnimationActive={!isLive}
                animationDuration={500}
              />
            </ComposedChart>
        </ChartContainer>
        
        {/* Legend explanation - v2.4.0: clarified difference between hits (rejections) and list size */}
        <div className="mt-4 text-xs text-muted-foreground text-center">
          <span className="text-chart-5">Bars</span> show tabu rejections
          {' • '}
          <span className="text-chart-3">Line</span> shows active list size
        </div>
      </CardContent>
    </Card>
  )
}
