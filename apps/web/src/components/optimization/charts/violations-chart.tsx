'use client'

import { AlertTriangle } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  type ChartConfig,
} from '@/components/ui/chart'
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

const chartConfig = {
  hardViolations: {
    label: "Hard Violations",
    color: "var(--destructive)",
  },
  softViolations: {
    label: "Soft Violations",
    color: "var(--color-chart-4)",
  },
} satisfies ChartConfig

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
    <Card className="w-full overflow-hidden border-border/70">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Constraint Violations
            </CardTitle>
            <CardDescription>
              Stacked view of hard and soft violations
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
                <div className="text-muted-foreground">|</div>
                <div>
                  <div className="text-xl font-bold text-chart-4">
                    {latest.softViolations}
                  </div>
                  <div className="text-xs text-muted-foreground">Soft</div>
                </div>
                <div className="text-muted-foreground">=</div>
                <div>
                  <div className="text-xl font-bold">
                    {latest.hardViolations + latest.softViolations}
                  </div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <BarChart
              data={decimatedData}
              margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="iteration"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                tickFormatter={formatIteration}
                type="number"
                scale="linear"
                domain={['dataMin', 'dataMax']}
                tick={{ fontSize: 11 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11 }}
                allowDecimals={false}
                label={{ value: 'Violations', angle: -90, position: 'insideLeft', fontSize: 12 }}
              />
              <ChartTooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null

                  const iteration = payload[0]?.payload?.iteration
                  const hardPoint = payload.find((p) => p.dataKey === 'hardViolations')
                  const softPoint = payload.find((p) => p.dataKey === 'softViolations')
                  const hardValue = (hardPoint?.value as number) || 0
                  const softValue = (softPoint?.value as number) || 0
                  const total = hardValue + softValue

                  return (
                    <div className="bg-background border border-border rounded-lg p-3 shadow-lg min-w-[150px]">
                      <p className="text-sm font-medium mb-2">Iteration {iteration}</p>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: String(hardPoint?.color ?? 'var(--destructive)') }} />
                            <span className="text-muted-foreground">Hard</span>
                          </div>
                          <span className="font-mono font-medium">{hardValue}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full" style={{ backgroundColor: String(softPoint?.color ?? 'var(--color-chart-4)') }} />
                            <span className="text-muted-foreground">Soft</span>
                          </div>
                          <span className="font-mono font-medium">{softValue}</span>
                        </div>
                        <div className="border-t pt-1 mt-1">
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span>Total</span>
                            <span className="font-mono">{total}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }}
              />
              <ChartLegend content={<ChartLegendContent />} />
                <Bar
                  dataKey="hardViolations"
                  stackId="violations"
                  fill="var(--destructive)"
                  radius={[0, 0, 4, 4]}
                  isAnimationActive={!isLive}
                  animationDuration={500}
                />
                <Bar
                  dataKey="softViolations"
                  stackId="violations"
                  fill="var(--color-chart-4)"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={!isLive}
                  animationDuration={500}
              />
            </BarChart>
          </ChartContainer>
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
