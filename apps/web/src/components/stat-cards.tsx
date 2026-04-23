'use client'

import {
  BookOpen,
  Users,
  Building2,
  Calendar,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { DashboardStats } from '@/lib/types'

interface StatCardsProps {
  stats: DashboardStats
}

export function StatCards({ stats }: StatCardsProps) {
  const hasCompletedOptimization =
    stats.latestBestCost !== undefined ||
    stats.latestTotalViolations !== undefined ||
    Boolean(stats.latestOptimizationName)
  const hardViolations = stats.latestHardViolations ?? 0
  const softViolations = stats.latestSoftViolations ?? 0
  const totalViolations = stats.latestTotalViolations ?? hardViolations + softViolations
  const conflictTrend = !hasCompletedOptimization
    ? 'No completed optimization yet'
    : totalViolations === 0
      ? 'No conflicts'
      : `Hard: ${hardViolations}, Soft: ${softViolations}`
  const conflictColor =
    !hasCompletedOptimization || totalViolations === 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : hardViolations > 0
        ? 'text-destructive'
        : 'text-amber-600 dark:text-amber-400'
  const conflictBgColor =
    !hasCompletedOptimization || totalViolations === 0
      ? 'bg-emerald-500/10'
      : hardViolations > 0
        ? 'bg-destructive/10'
        : 'bg-amber-500/10'
  const conflictBorderColor =
    !hasCompletedOptimization || totalViolations === 0
      ? 'border-emerald-500/20'
      : hardViolations > 0
        ? 'border-destructive/20'
        : 'border-amber-500/20'
  const bestCostValue = hasCompletedOptimization && stats.latestBestCost !== undefined
    ? stats.latestBestCost.toFixed(4).replace(/\.?0+$/, '')
    : '-'
  const bestCostTrend = hasCompletedOptimization
    ? stats.latestOptimizationName || 'Last optimization result'
    : 'No completed optimization yet'

  const cards = [
    {
      title: 'Total Courses',
      value: stats.totalCourses,
      icon: BookOpen,
      description: 'Active courses this semester',
      trend: 'Terdaftar di sistem',
      color: 'text-chart-1',
      bgColor: 'bg-chart-1/10',
      borderColor: 'border-chart-1/20',
    },
    {
      title: 'Lecturers',
      value: stats.totalLecturers,
      icon: Users,
      description: 'Faculty members assigned',
      trend: 'Terdaftar di sistem',
      color: 'text-chart-2',
      bgColor: 'bg-chart-2/10',
      borderColor: 'border-chart-2/20',
    },
    {
      title: 'Rooms',
      value: stats.totalRooms,
      icon: Building2,
      description: 'Available classrooms',
      trend: `${Math.round(stats.utilizationRate * 100)}% utilization`,
      color: 'text-chart-3',
      bgColor: 'bg-chart-3/10',
      borderColor: 'border-chart-3/20',
    },
    {
      title: 'Scheduled Sessions',
      value: stats.scheduledSessions,
      icon: Calendar,
      description: 'Weekly class sessions',
      trend: 'Sesi terjadwal',
      color: 'text-chart-4',
      bgColor: 'bg-chart-4/10',
      borderColor: 'border-chart-4/20',
    },
    {
      title: 'Conflicts',
      value: hasCompletedOptimization ? totalViolations : '-',
      icon: AlertTriangle,
      description: 'Schedule conflicts detected',
      trend: conflictTrend,
      color: conflictColor,
      bgColor: conflictBgColor,
      borderColor: conflictBorderColor,
    },
    {
      title: 'Best Cost',
      value: bestCostValue,
      icon: TrendingUp,
      description: 'Optimization quality',
      trend: bestCostTrend,
      color: 'text-chart-5',
      bgColor: 'bg-chart-5/10',
      borderColor: 'border-chart-5/20',
    },
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <Card 
          key={card.title} 
          className="group bg-card border-border/60 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 cursor-default"
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.title}
            </CardTitle>
            <div className={`p-2 rounded-lg ${card.bgColor} ${card.borderColor} border group-hover:scale-110 transition-transform duration-300`}>
              <card.icon className={`size-4 ${card.color}`} />
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-foreground group-hover:text-primary transition-colors duration-300">
              {card.value}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{card.trend}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
