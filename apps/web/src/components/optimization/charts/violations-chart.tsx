'use client'

import {
  BarChart,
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

interface ViolationsDataPoint {
  iteration: number
  hardViolations: number
  softViolations: number
}

interface ViolationsChartProps {
  data: ViolationsDataPoint[]
  maxPoints?: number
  isLive?: boolean
}

export function ViolationsChart({
  data,
  maxPoints = 500,
  isLive = false,
}: ViolationsChartProps) {
  // Aggregate data for better visualization when decimated
  const { data: decimatedData, isDecimated, compressionRatio } = useChartData(data, {
    maxPoints,
    algorithm: 'step',
    useSlidingWindow: isLive,
    windowSize: 1000,
  })

  // Get latest values
  const latest = data[data.length - 1]
  const hasViolations = latest && (latest.hardViolations > 0 || latest.softViolations > 0)

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base">Constraint Violations</CardTitle>
            <CardDescription>
              Hard and soft violations over iterations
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
                  <div className="text-xl font-bold text-destructive">
                    {latest.hardViolations}
                  </div>
                  <div className="text-xs text-muted-foreground">Hard</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-amber-600 dark:text-amber-400">
                    {latest.softViolations}
                  </div>
                  <div className="text-xs text-muted-foreground">Soft</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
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
                allowDecimals={false}
                label={{ value: 'Violations', angle: -90, position: 'insideLeft', fontSize: 12 }}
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
                dataKey="hardViolations"
                name="Hard Violations"
                fill="#ef4444"
                radius={[2, 2, 0, 0]}
                isAnimationActive={!isLive}
                animationDuration={500}
              />
              
              <Bar
                dataKey="softViolations"
                name="Soft Violations"
                fill="#f59e0b"
                radius={[2, 2, 0, 0]}
                isAnimationActive={!isLive}
                animationDuration={500}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        {!hasViolations && (
          <div className="mt-4 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
            <p className="text-sm text-emerald-600 dark:text-emerald-400 text-center">
              No violations detected - solution is valid! ✓
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
