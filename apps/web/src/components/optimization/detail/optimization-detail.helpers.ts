import { Activity, CheckCircle2, Pause, XCircle } from 'lucide-react'
import { OptimizationStatus } from '@/integrations/api/optimization/optimization.types'

export function getStatusConfig(status: OptimizationStatus | string) {
  switch (status) {
    case OptimizationStatus.RUNNING:
      return {
        icon: Activity,
        bgColor: 'bg-amber-500/10',
        borderColor: 'border-amber-500/20',
        textColor: 'text-amber-600 dark:text-amber-400',
        badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
      }
    case OptimizationStatus.COMPLETED:
      return {
        icon: CheckCircle2,
        bgColor: 'bg-emerald-500/10',
        borderColor: 'border-emerald-500/20',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
      }
    case OptimizationStatus.FAILED:
      return {
        icon: XCircle,
        bgColor: 'bg-destructive/10',
        borderColor: 'border-destructive/20',
        textColor: 'text-destructive',
        badgeClass: 'bg-destructive/10 text-destructive border-destructive/20',
      }
    case OptimizationStatus.CANCELLED:
      return {
        icon: Pause,
        bgColor: 'bg-muted',
        borderColor: 'border-border',
        textColor: 'text-muted-foreground',
        badgeClass: 'bg-muted text-muted-foreground border-border',
      }
    default:
      return {
        icon: Activity,
        bgColor: 'bg-blue-500/10',
        borderColor: 'border-blue-500/20',
        textColor: 'text-blue-600 dark:text-blue-400',
        badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
      }
  }
}
