'use client'

import {
  AreaChart,
  Area,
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
    <Card className="w-full">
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
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {latest.temperature.toExponential(2)}
              </div>
              <div className="text-xs text-muted-foreground">Current Temperature</div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={decimatedData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <defs>
                <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              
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
                tickFormatter={(value) => value.toExponential(1)}
                label={{ value: 'Temperature', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const temp = payload[0].value as number
                    return (
                      <div className="bg-background border border-border rounded-lg p-3 shadow-lg">
                        <p className="text-sm font-medium mb-1">Iteration {label}</p>
                        <p className="text-xs text-amber-600">
                          Temperature: {temp.toExponential(2)}
                        </p>
                      </div>
                    )
                  }
                  return null
                }}
              />
              
              <Area
                type="monotone"
                dataKey="temperature"
                name="Temperature"
                stroke="#f59e0b"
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
                  stroke="#ef4444"
                  strokeDasharray="3 3"
                  label={{ value: 'R', position: 'top', fontSize: 10, fill: '#ef4444' }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-amber-500" />
            <span className="text-xs text-muted-foreground">Temperature</span>
          </div>
          {hasReheating && (
            <div className="flex items-center gap-2">
              <div className="w-3 h-0.5 bg-red-500" />
              <span className="text-xs text-muted-foreground">Reheating Events</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
