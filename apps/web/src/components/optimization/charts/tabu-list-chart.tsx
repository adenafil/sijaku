'use client'

import {
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
  const totalHits = data.reduce((sum, d) => sum + d.tabuHits, 0)

  return (
    <Card className="w-full">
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
                  <div className="text-xl font-bold text-purple-600 dark:text-purple-400">
                    {totalHits.toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">Total Rejections</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-cyan-600 dark:text-cyan-400">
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
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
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
              
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
                        <p className="text-sm font-medium mb-1">Iteration {label}</p>
                        {payload.map((entry, index) => (
                          <p key={index} className="text-xs" style={{ color: entry.color }}>
                            {entry.name}: {entry.value}
                          </p>
                        ))}
                      </div>
                    )
                  }
                  return null
                }}
              />
              
              <Legend wrapperStyle={{ fontSize: 12 }} />
              
              <Bar
                yAxisId="left"
                dataKey="tabuHits"
                name="Tabu Rejections"
                fill="#9333ea"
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
                stroke="#06b6d4"
                strokeWidth={2}
                dot={false}
                isAnimationActive={!isLive}
                animationDuration={500}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend explanation - v2.4.0: clarified difference between hits (rejections) and list size */}
        <div className="mt-4 text-xs text-muted-foreground text-center">
          <span className="text-purple-600 dark:text-purple-400">Bars</span> show tabu rejections
          {' • '}
          <span className="text-cyan-600 dark:text-cyan-400">Line</span> shows active list size
        </div>
      </CardContent>
    </Card>
  )
}
