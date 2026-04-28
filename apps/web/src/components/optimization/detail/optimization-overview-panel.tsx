import { AlertTriangle, BarChart3, CheckCircle2, Hash, TrendingDown } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import type { OperatorStat } from '@/integrations/api/optimization/optimization.types'

export function MetricCard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  color,
  trend,
  progress
}: {
  title: string
  value: string
  subtitle?: string
  icon: React.ComponentType<{ className?: string }>
  color: 'blue' | 'green' | 'amber' | 'purple' | 'red'
  trend?: string
  progress?: number
}) {
  const colorClasses = {
    blue: 'bg-chart-1/10 text-chart-1 border-chart-1/20',
    green: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    purple: 'bg-chart-5/10 text-chart-5 border-chart-5/20',
    red: 'bg-destructive/10 text-destructive border-destructive/20',
  }

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
            <Icon className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <div className="text-2xl font-bold truncate">{value}</div>
              {trend && (
                <span className="text-xs font-medium text-emerald-600 flex items-center">
                  <TrendingDown className="h-3 w-3 mr-0.5" />
                  {trend}
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground">{title}</div>
            {subtitle && <div className="text-xs text-muted-foreground/70">{subtitle}</div>}
            {progress !== undefined && (
              <div className="mt-2">
                <Progress value={progress} className="h-1" />
                <div className="text-xs text-muted-foreground mt-0.5">{progress.toFixed(0)}%</div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export function ViolationCard({ title, value, type }: { title: string; value: number; type: 'hard' | 'soft' | 'total' }) {
  const config = {
    hard: {
      bg: value === 0 ? 'bg-emerald-500/10' : 'bg-destructive/10',
      border: value === 0 ? 'border-emerald-500/20' : 'border-destructive/20',
      text: value === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive',
      icon: value === 0 ? CheckCircle2 : AlertTriangle,
    },
    soft: {
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      text: 'text-amber-600 dark:text-amber-400',
      icon: AlertTriangle,
    },
    total: {
      bg: 'bg-muted',
      border: 'border-border',
      text: 'text-foreground',
      icon: Hash,
    }
  }

  const { bg, border, text, icon: Icon } = config[type]

  return (
    <div className={`p-4 rounded-lg ${bg} border ${border} text-center`}>
      <Icon className={`h-5 w-5 mx-auto mb-2 ${text}`} />
      <div className={`text-2xl font-bold ${text}`}>{value}</div>
      <div className="text-xs text-muted-foreground">{title}</div>
    </div>
  )
}

export function OperatorStatsPanel({ operatorStats }: { operatorStats: OperatorStat[] }) {
  const sorted = [...operatorStats].sort((a, b) => b.attempts - a.attempts)
  const maxAttempts = Math.max(...sorted.map(s => s.attempts), 1)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart3 className="h-4 w-4" />
          Operator Statistics
        </CardTitle>
        <CardDescription>Performance breakdown of each neighborhood operator</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="text-left p-2 font-medium">Operator</th>
                <th className="text-right p-2 font-medium">Attempts</th>
                <th className="text-right p-2 font-medium">Improvements</th>
                <th className="text-right p-2 font-medium">Accepted</th>
                <th className="text-right p-2 font-medium">Success Rate</th>
                <th className="p-2 font-medium w-32">Usage</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((stat) => (
                <tr key={stat.operatorName} className="border-b border-border/50 hover:bg-muted/50">
                  <td className="p-2 font-medium">{stat.operatorName}</td>
                  <td className="p-2 text-right font-mono">{stat.attempts.toLocaleString()}</td>
                  <td className="p-2 text-right font-mono">
                    <span className={stat.improvements > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>
                      {stat.improvements.toLocaleString()}
                    </span>
                  </td>
                  <td className="p-2 text-right font-mono">{stat.accepted.toLocaleString()}</td>
                  <td className="p-2 text-right">
                    <Badge
                      variant="outline"
                      className={
                        stat.successRate >= 0.1
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                          : stat.successRate > 0
                            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                            : 'bg-muted text-muted-foreground border-border'
                      }
                    >
                      {(stat.successRate * 100).toFixed(1)}%
                    </Badge>
                  </td>
                  <td className="p-2">
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-chart-1 h-2 rounded-full transition-all"
                        style={{ width: `${(stat.attempts / maxAttempts) * 100}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
