import { cn } from '@/lib/utils'

interface TableSkeletonProps {
  rows?: number
  columns?: number
  className?: string
  compact?: boolean
}

export function TableSkeleton({ rows = 7, columns = 6, className, compact = false }: TableSkeletonProps) {
  const headerHeight = compact ? 'h-3.5' : 'h-4'
  const rowHeight = compact ? 'h-3.5' : 'h-4'

  return (
    <div className={cn('relative overflow-hidden rounded-xl border border-border/60 bg-gradient-to-b from-background to-muted/20 p-4', className)}>
      <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-background/40 to-transparent" />

      <div className="space-y-4">
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, index) => (
            <div key={`header-${index}`} className={cn('animate-pulse rounded-md bg-muted/80', headerHeight)} />
          ))}
        </div>

        <div className="space-y-3">
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <div key={`row-${rowIndex}`} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
              {Array.from({ length: columns }).map((__, colIndex) => (
                <div
                  key={`cell-${rowIndex}-${colIndex}`}
                  className={cn('animate-pulse rounded-md bg-muted/60', rowHeight, colIndex === 0 ? 'w-[92%]' : 'w-full')}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
