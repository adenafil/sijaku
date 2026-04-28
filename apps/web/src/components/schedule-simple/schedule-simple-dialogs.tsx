import type { Dispatch, SetStateAction } from 'react'
import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, Info, RefreshCw, RotateCcw, Save } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { sumViolationCount, type GroupedViolation } from '@/components/schedule/schedule-violations'
import type { WorkerConstraintValidationResult } from '@/integrations/api/schedules'
import type { ViewMode } from './schedule-simple.types'

interface ScheduleSimpleDialogsProps {
  bulkSavePending: boolean
  canSaveChanges: boolean
  draftChangesCount: number
  draftSignature: string
  draftStatusLabel: string
  effectiveOptimizationId: string | null
  groupedHardViolations: GroupedViolation[]
  groupedSoftViolations: GroupedViolation[]
  hardViolationCount: number
  isCheckingBaseline: boolean
  isConstraintDialogOpen: boolean
  isDraftViolationView: boolean
  isQuickActionLoading: boolean
  isQuickActionsDialogOpen: boolean
  isTipDialogOpen: boolean
  isTipDismissed: boolean
  lastCheckedSignature: string | null
  modalResult: WorkerConstraintValidationResult | null
  onCheckConstraints: () => void
  onConstraintDialogOpenChange: (open: boolean) => void
  onDismissTip: () => void
  onDiscardFromQuickActions: () => void
  onOpenConstraintsFromQuickActions: () => void
  onSaveFromQuickActions: () => void
  QuickActionIcon: LucideIcon
  quickActionButtonClass: string
  quickActionButtonLabel: string
  setIsQuickActionsDialogOpen: Dispatch<SetStateAction<boolean>>
  setIsTipDialogOpen: Dispatch<SetStateAction<boolean>>
  validatePending: boolean
  viewMode: ViewMode
}

export function ScheduleSimpleDialogs({
  bulkSavePending,
  canSaveChanges,
  draftChangesCount,
  draftSignature,
  draftStatusLabel,
  effectiveOptimizationId,
  groupedHardViolations,
  groupedSoftViolations,
  hardViolationCount,
  isCheckingBaseline,
  isConstraintDialogOpen,
  isDraftViolationView,
  isQuickActionLoading,
  isQuickActionsDialogOpen,
  isTipDialogOpen,
  isTipDismissed,
  lastCheckedSignature,
  modalResult,
  onCheckConstraints,
  onConstraintDialogOpenChange,
  onDismissTip,
  onDiscardFromQuickActions,
  onOpenConstraintsFromQuickActions,
  onSaveFromQuickActions,
  QuickActionIcon,
  quickActionButtonClass,
  quickActionButtonLabel,
  setIsQuickActionsDialogOpen,
  setIsTipDialogOpen,
  validatePending,
  viewMode,
}: ScheduleSimpleDialogsProps) {
  const hasPendingChanges = draftChangesCount > 0

  return (
    <>
      <div className="fixed bottom-4 right-4 z-30 sm:bottom-6 sm:right-6">
        <Button
          type="button"
          size="icon"
          className={`relative h-14 w-14 rounded-full shadow-lg ${quickActionButtonClass}`}
          onClick={() => setIsQuickActionsDialogOpen(true)}
          aria-label={quickActionButtonLabel}
        >
          <QuickActionIcon className={`h-5 w-5 ${isQuickActionLoading ? 'animate-spin' : ''}`} />
        </Button>
        {hasPendingChanges && (
          <span className="pointer-events-none absolute -right-1 -top-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
            {draftChangesCount}
          </span>
        )}
      </div>

      <Dialog open={isQuickActionsDialogOpen} onOpenChange={setIsQuickActionsDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Save className="h-4 w-4 text-primary" />
              Quick Save Actions
            </DialogTitle>
            <DialogDescription>
              Check constraints and save schedule updates from one focused action panel.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Validation State</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{draftStatusLabel}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Hard Violations</p>
                <p className="mt-1 text-sm font-semibold text-red-600 dark:text-red-400">{hardViolationCount}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Ready To Save</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{canSaveChanges ? 'Yes' : 'Not yet'}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="outline"
                onClick={() => { onCheckConstraints() }}
                disabled={!effectiveOptimizationId || validatePending || isCheckingBaseline}
                className="gap-2 justify-start sm:justify-center"
              >
                <RefreshCw className={`h-4 w-4 ${validatePending || isCheckingBaseline ? 'animate-spin' : ''}`} />
                {hasPendingChanges ? 'Check Constraints' : 'Check Baseline'}
              </Button>

              <Button
                onClick={() => { onSaveFromQuickActions() }}
                disabled={!canSaveChanges}
                className="gap-2 justify-start sm:justify-center"
              >
                {bulkSavePending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {bulkSavePending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="ghost"
                onClick={onOpenConstraintsFromQuickActions}
                disabled={!modalResult}
                className="gap-2 justify-start sm:justify-center"
              >
                <AlertTriangle className="h-4 w-4" />
                Show Constraints
              </Button>

              <Button
                variant="ghost"
                onClick={onDiscardFromQuickActions}
                disabled={!hasPendingChanges || bulkSavePending}
                className="gap-2 justify-start sm:justify-center"
              >
                <RotateCcw className="h-4 w-4" />
                Discard Draft
              </Button>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsQuickActionsDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isTipDialogOpen} onOpenChange={setIsTipDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" />
              Scheduling Tip
            </DialogTitle>
            <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
              {viewMode === 'grid'
                ? 'Drag and drop course cards to reschedule across rooms, days, or times. Cards matching the selected basis are highlighted.'
                : 'List view shows all schedules grouped by day. Use the Edit button on each card, or switch to Grid for drag and drop.'}
              {' '}Run Check Constraints before Save Changes after every edit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setIsTipDialogOpen(false)}>
              Close
            </Button>
            {!isTipDismissed && (
              <Button
                type="button"
                variant="link"
                onClick={onDismissTip}
                className="h-auto p-0 text-xs text-muted-foreground"
              >
                Don&apos;t notify me again
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isConstraintDialogOpen} onOpenChange={onConstraintDialogOpenChange}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Constraint Validation Result</DialogTitle>
            <DialogDescription>
              {isDraftViolationView
                ? lastCheckedSignature === draftSignature
                  ? 'Menampilkan violation yang ditambahkan oleh draft perubahan saat ini.'
                  : 'Hasil validasi draft ini mungkin stale. Klik Check Constraints untuk memperbarui.'
                : 'Menampilkan baseline violation pada jadwal tersimpan saat ini.'}
            </DialogDescription>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="bg-muted/40 border-border/60">
                {isDraftViolationView ? 'Draft Diff View' : 'Baseline View'}
              </Badge>
              {isDraftViolationView && lastCheckedSignature !== draftSignature && (
                <Badge variant="outline" className="bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400">
                  Stale Result
                </Badge>
              )}
            </div>
          </DialogHeader>

          {modalResult ? (
            <div className="space-y-4 overflow-y-auto pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Card className="border-border/60">
                  <CardContent className="py-3">
                    <p className="text-xs text-muted-foreground">
                      {isDraftViolationView ? 'Added Hard Violations' : 'Current Hard Violations'}
                    </p>
                    <p className="text-xl font-semibold text-red-600 dark:text-red-400">
                      {isDraftViolationView
                        ? modalResult.diff
                          ? sumViolationCount(modalResult.diff.addedHardViolations)
                          : modalResult.summary.hardViolationCount
                        : modalResult.summary.hardViolationCount}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-border/60">
                  <CardContent className="py-3">
                    <p className="text-xs text-muted-foreground">
                      {isDraftViolationView ? 'Added Soft Violations' : 'Current Soft Violations'}
                    </p>
                    <p className="text-xl font-semibold text-amber-600 dark:text-amber-400">
                      {isDraftViolationView
                        ? modalResult.diff
                          ? sumViolationCount(modalResult.diff.addedSoftViolations)
                          : modalResult.summary.softViolationCount
                        : modalResult.summary.softViolationCount}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-border/60">
                  <CardContent className="py-3">
                    <p className="text-xs text-muted-foreground">
                      {isDraftViolationView ? 'Score Delta' : 'Current Score'}
                    </p>
                    <p className="text-xl font-semibold">
                      {isDraftViolationView
                        ? modalResult.diff
                          ? `${(modalResult.diff.scoreDelta * 100).toFixed(1)}%`
                          : `${(modalResult.summary.score * 100).toFixed(1)}%`
                        : `${(modalResult.summary.score * 100).toFixed(1)}%`}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card className="border-red-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-red-600 dark:text-red-400">
                      {isDraftViolationView ? 'Added Hard Constraints' : 'Current Hard Constraints'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[300px] overflow-y-auto">
                    {groupedHardViolations.length > 0 ? (
                      groupedHardViolations.map((item) => (
                        <div key={item.name} className="space-y-2 rounded-md border border-red-500/20 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{item.name}</span>
                            <Badge variant="destructive">{item.count}</Badge>
                          </div>
                          {item.descriptions.length > 0 && (
                            <div className="space-y-1">
                              {item.descriptions.map((description, index) => (
                                <p key={`${item.name}-hard-desc-${index}`} className="text-xs text-muted-foreground">
                                  - {description}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {isDraftViolationView
                          ? 'Tidak ada hard violation baru dari perubahan ini.'
                          : 'Tidak ada hard violation pada kondisi saat ini.'}
                      </p>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-amber-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-amber-600 dark:text-amber-400">
                      {isDraftViolationView ? 'Added Soft Constraints' : 'Current Soft Constraints'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 max-h-[300px] overflow-y-auto">
                    {groupedSoftViolations.length > 0 ? (
                      groupedSoftViolations.map((item) => (
                        <div key={item.name} className="space-y-2 rounded-md border border-amber-500/20 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{item.name}</span>
                            <Badge variant="secondary">{item.count}</Badge>
                          </div>
                          {item.descriptions.length > 0 && (
                            <div className="space-y-1">
                              {item.descriptions.map((description, index) => (
                                <p key={`${item.name}-soft-desc-${index}`} className="text-xs text-muted-foreground">
                                  - {description}
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        {isDraftViolationView
                          ? 'Tidak ada soft violation baru dari perubahan ini.'
                          : 'Tidak ada soft violation pada kondisi saat ini.'}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {isDraftViolationView && modalResult.diff && (
                <Card className="border-border/60">
                  <CardContent className="py-3 text-xs text-muted-foreground">
                    Baseline hard/soft: {modalResult.baselineSummary?.hardViolationCount ?? 0}/
                    {modalResult.baselineSummary?.softViolationCount ?? 0} | Simulated hard/soft: {modalResult.summary.hardViolationCount}/
                    {modalResult.summary.softViolationCount}
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-sm text-muted-foreground">
              Belum ada hasil validasi. Jalankan Check Constraints dulu.
            </div>
          )}

          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => onConstraintDialogOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
