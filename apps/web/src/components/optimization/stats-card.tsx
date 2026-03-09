'use client'

import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  unit?: string
  icon: React.ReactNode
  color: 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'cyan'
  trend?: {
    direction: 'up' | 'down' | 'neutral'
    value: string
    label?: string
  }
  isLoading?: boolean
  isUpdating?: boolean
  onClick?: () => void
  tooltip?: string
}

export function StatCard({
  title,
  value,
  subtitle,
  unit,
  icon,
  color,
  trend,
  isLoading,
  isUpdating,
  onClick,
  tooltip,
}: StatCardProps) {
  const [isPulse, setIsPulse] = useState(false)

  // Trigger pulse animation when isUpdating changes
  useEffect(() => {
    if (isUpdating) {
      setIsPulse(true)
      const timer = setTimeout(() => setIsPulse(false), 1000)
      return () => clearTimeout(timer)
    }
  }, [isUpdating, value])

  const colorClasses = {
    blue: {
      bg: 'bg-blue-500/10',
      border: 'border-blue-500/20',
      text: 'text-blue-600 dark:text-blue-400',
      iconBg: 'bg-blue-500/20',
    },
    green: {
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/20',
      text: 'text-emerald-600 dark:text-emerald-400',
      iconBg: 'bg-emerald-500/20',
    },
    amber: {
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/20',
      text: 'text-amber-600 dark:text-amber-400',
      iconBg: 'bg-amber-500/20',
    },
    red: {
      bg: 'bg-red-500/10',
      border: 'border-red-500/20',
      text: 'text-red-600 dark:text-red-400',
      iconBg: 'bg-red-500/20',
    },
    purple: {
      bg: 'bg-purple-500/10',
      border: 'border-purple-500/20',
      text: 'text-purple-600 dark:text-purple-400',
      iconBg: 'bg-purple-500/20',
    },
    cyan: {
      bg: 'bg-cyan-500/10',
      border: 'border-cyan-500/20',
      text: 'text-cyan-600 dark:text-cyan-400',
      iconBg: 'bg-cyan-500/20',
    },
  }

  const colors = colorClasses[color]

  if (isLoading) {
    return (
      <div className={cn(
        "p-4 rounded-xl border bg-muted/30 animate-pulse",
        onClick && "cursor-pointer hover:scale-[1.02] transition-transform"
      )}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted" />
          <div className="flex-1">
            <div className="h-4 w-24 bg-muted rounded" />
            <div className="h-8 w-20 bg-muted rounded mt-1" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        "p-4 rounded-xl border transition-all duration-200",
        colors.bg,
        colors.border,
        onClick && "cursor-pointer hover:scale-[1.02] hover:shadow-lg",
        isPulse && "ring-2 ring-offset-2 ring-offset-background ring-opacity-50",
        isPulse && colors.border.replace('border-', 'ring-')
      )}
      onClick={onClick}
      title={tooltip}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <div className={cn("p-2 rounded-lg", colors.iconBg, colors.text)}>
              {icon}
            </div>
          </div>
          
          <div className="mt-3">
            <div className={cn("text-2xl font-bold truncate", colors.text)}>
              {value}
              {unit && <span className="text-sm font-normal ml-1">{unit}</span>}
            </div>
            
            <div className="text-xs text-muted-foreground mt-1">{title}</div>
            
            {subtitle && (
              <div className="text-xs text-muted-foreground/70 mt-0.5">{subtitle}</div>
            )}
            
            {trend && (
              <div className={cn(
                "text-xs mt-1.5 flex items-center gap-1",
                trend.direction === 'down' && 'text-emerald-600 dark:text-emerald-400',
                trend.direction === 'up' && 'text-red-600 dark:text-red-400',
                trend.direction === 'neutral' && 'text-muted-foreground'
              )}>
                <span>
                  {trend.direction === 'down' && '↓'}
                  {trend.direction === 'up' && '↑'}
                  {trend.direction === 'neutral' && '→'}
                  {trend.value}
                </span>
                {trend.label && (
                  <span className="text-muted-foreground"> ({trend.label})</span>
                )}
              </div>
            )}
          </div>
        </div>
        
        {isUpdating && (
          <div className={cn("w-2 h-2 rounded-full animate-pulse", colors.text.replace('text-', 'bg-'))} />
        )}
      </div>
    </div>
  )
}
