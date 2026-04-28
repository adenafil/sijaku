import { Link } from '@tanstack/react-router'
import { Activity, Loader2, Pause } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'
import { getStatusConfig } from './optimization-detail.helpers'

export interface OptimizationDetailHeaderProps {
  id: string
  name: string
  status: OptimizationStatus | string
  algorithmType?: string | null
  createdAt: string | Date
  duration?: string
  isCancelling: boolean
  onCancel: () => void
}

export function OptimizationDetailHeader({
  id,
  name,
  status,
  createdAt,
  duration,
  isCancelling,
  onCancel,
}: OptimizationDetailHeaderProps) {
  const statusConfig = getStatusConfig(status)
  const StatusIcon = statusConfig.icon
  const isRunning = status === OptimizationStatus.RUNNING

  return (
    <>
      <nav className="flex items-center text-sm text-muted-foreground">
        <Link to="/optimization" className="transition-colors hover:text-foreground">
          Optimizations
        </Link>
        <span className="mx-2">/</span>
        <span className="max-w-[200px] truncate font-medium text-foreground">
          {name}
        </span>
      </nav>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`rounded-xl border p-2 ${statusConfig.bgColor} ${statusConfig.borderColor}`}
          >
            <StatusIcon className={`h-5 w-5 ${statusConfig.textColor}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-semibold text-foreground">{name}</h2>
              <Badge variant="outline" className={statusConfig.badgeClass}>
                {status}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {duration
                ? `Duration: ${duration}`
                : `Created ${new Date(createdAt).toLocaleString()}`}
            </p>
          </div>
        </div>

        {isRunning && (
          <div className="flex items-center gap-2">
            <Button
              variant="destructive"
              onClick={onCancel}
              disabled={isCancelling}
            >
              {isCancelling ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Pause className="mr-2 h-4 w-4" />
              )}
              {isCancelling ? 'Stopping...' : 'Stop'}
            </Button>
            <Link to="/optimization/monitor/$id" params={{ id }}>
              <Button variant="outline">
                <Activity className="mr-2 h-4 w-4" />
                Monitor
              </Button>
            </Link>
          </div>
        )}
      </div>
    </>
  )
}
