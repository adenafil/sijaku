import { Calendar, Grid3X3, List, Maximize, Minimize } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { WorkerConstraintValidationResult } from '@/integrations/api/schedules'
import type { ScheduleViewBasis, ViewMode } from './schedule-simple.types'
import { BASIS_LABELS } from './schedule-simple-selectors'

interface ScheduleSimpleToolbarProps {
  baselineValidationResult: WorkerConstraintValidationResult | null
  draftChangesCount: number
  draftStatusClass: string
  draftStatusLabel: string
  hasPendingChanges: boolean
  isFullscreen: boolean
  nextFindPositionLabel: string | null
  onBasisChange: (value: string) => void
  onFindNext: () => void
  onSelectedValueChange: (value: string) => void
  onToggleFullscreen: () => void
  onViewModeChange: (value: ViewMode) => void
  orderedFindMatchesCount: number
  pageTitle: string
  selectedValue: string
  selectionOptions: string[]
  viewBasis: ScheduleViewBasis
  viewDescription: string
  viewMode: ViewMode
}

export function ScheduleSimpleToolbar({
  baselineValidationResult,
  draftChangesCount,
  draftStatusClass,
  draftStatusLabel,
  hasPendingChanges,
  isFullscreen,
  nextFindPositionLabel,
  onBasisChange,
  onFindNext,
  onSelectedValueChange,
  onToggleFullscreen,
  onViewModeChange,
  orderedFindMatchesCount,
  pageTitle,
  selectedValue,
  selectionOptions,
  viewBasis,
  viewDescription,
  viewMode,
}: ScheduleSimpleToolbarProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-chart-4/10 border border-chart-4/20">
            <Calendar className="h-5 w-5 text-chart-4" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">{pageTitle}</h2>
            <p className="text-sm text-muted-foreground">
              {viewDescription}
            </p>
          </div>
        </div>
      </div>

      <Card className="border-border/60">
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Select value={viewBasis} onValueChange={onBasisChange}>
                <SelectTrigger className="w-full sm:w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="class">Based on Class</SelectItem>
                  <SelectItem value="lecturer">Based on Lecturer</SelectItem>
                  <SelectItem value="room">Based on Room</SelectItem>
                </SelectContent>
              </Select>

              <Select value={selectedValue} onValueChange={onSelectedValueChange}>
                <SelectTrigger className="w-full sm:w-[200px]">
                  <SelectValue placeholder={`Select ${BASIS_LABELS[viewBasis]}`} />
                </SelectTrigger>
                <SelectContent>
                  {selectionOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Tabs
                value={viewMode}
                onValueChange={(value) => onViewModeChange(value as ViewMode)}
                className="shrink-0"
              >
                <TabsList className="h-9">
                  <TabsTrigger value="grid" className="gap-2">
                    <Grid3X3 className="h-4 w-4" />
                    <span className="hidden sm:inline">Grid</span>
                  </TabsTrigger>
                  <TabsTrigger value="list" className="gap-2">
                    <List className="h-4 w-4" />
                    <span className="hidden sm:inline">List</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={draftStatusClass}>
                {draftStatusLabel}
              </Badge>

              {hasPendingChanges && (
                <Badge variant="outline" className="bg-primary/10 border-primary/20 text-primary">
                  {draftChangesCount} Draft Change{draftChangesCount > 1 ? 's' : ''}
                </Badge>
              )}

              {baselineValidationResult && !hasPendingChanges && (
                <Badge
                  variant="outline"
                  className={
                    baselineValidationResult.summary.hardViolationCount > 0
                      ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  }
                >
                  Baseline: {baselineValidationResult.summary.hardViolationCount} hard
                </Badge>
              )}

              {viewMode === 'grid' && selectedValue && orderedFindMatchesCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onFindNext}
                  aria-label="Find next matching schedule card"
                  title="Find next matching schedule card"
                >
                  Find Next ({nextFindPositionLabel})
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={onToggleFullscreen}
                className="gap-2"
              >
                {isFullscreen ? (
                  <>
                    <Minimize className="h-4 w-4" />
                    <span className="hidden sm:inline">Exit</span>
                  </>
                ) : (
                  <>
                    <Maximize className="h-4 w-4" />
                    <span className="hidden sm:inline">Full</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
