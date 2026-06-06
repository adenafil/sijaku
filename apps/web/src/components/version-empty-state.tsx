import { Link } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface VersionEmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  semesterLabel: string
  primaryActionLabel?: string
  onPrimaryAction?: () => void
  settingsLabel?: string
}

export function VersionEmptyState({
  icon: Icon,
  title,
  description,
  semesterLabel,
  primaryActionLabel,
  onPrimaryAction,
  settingsLabel = 'Kelola versi akademik',
}: VersionEmptyStateProps) {
  return (
    <Card className="overflow-hidden border-dashed border-border/70 bg-gradient-to-br from-background via-muted/20 to-chart-1/5 shadow-sm">
      <CardContent className="flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
            <Icon className="size-5" />
          </div>
          <div className="space-y-2">
            <Badge variant="outline" className="bg-background/80 text-muted-foreground">
              {semesterLabel}
            </Badge>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-foreground">{title}</h3>
              <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {primaryActionLabel && onPrimaryAction ? (
            <Button onClick={onPrimaryAction}>{primaryActionLabel}</Button>
          ) : null}
          <Button asChild variant="outline">
            <Link to="/settings">
              {settingsLabel}
              <ArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
