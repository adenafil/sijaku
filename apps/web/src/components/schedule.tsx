import { useState, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { AlertTriangle, Calendar, Info, Maximize, Minimize, MoveHorizontal, RefreshCw, RotateCcw, Save } from 'lucide-react'

import { DashboardHeader } from '@/components/dashboard-header'
import { VersionEmptyState } from '@/components/version-empty-state'
import type { ScheduleEditSaveResult } from '@/components/schedule/schedule-edit.types'
import { validateAndApplyScheduleChange } from '@/components/schedule/schedule-change-request'
import {
  getScheduleDataPlacementSignature,
  shouldApplyIncomingScheduleData,
} from '@/components/schedule/schedule-data-sync'
import type { ScheduleDensity } from '@/components/schedule/schedule-density'
import type { ScheduleInteractionMode } from '@/components/schedule/schedule-interaction'
import { ScheduleGridWrapper } from '@/components/schedule/schedule-grid-wrapper'
import {
  getTipDialogState,
  persistTipDismissForSession,
} from '@/components/schedule/schedule-tip-state'
import {
  groupViolations,
  sumViolationCount,
} from '@/components/schedule/schedule-violations'
import { useAuth } from '@/hooks/use-auth'
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import { getScheduleEntryIdentity } from '@/lib/schedule-placement'
import { transformSchedulesToScheduleData } from '@/lib/schedule-transformer'
import { buildValidateScheduleChanges } from '@/lib/schedule-validation-changes'
import { useBulkSaveWithWorker, useValidateWithWorker } from '@/integrations/api/schedules'
import { useGeneralSettings } from '@/integrations/api/settings'
import { getActiveSemesterLabel } from '@/lib/academic-version'
import type {
  WorkerConstraintValidationResult,
} from '@/integrations/api/schedules'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'

interface SchedulePageProps {
  data?: ScheduleData
  optimizationId?: string
  density?: ScheduleDensity
  interactionMode?: ScheduleInteractionMode
  enableMobileDirectEditAssist?: boolean
  footer?: ReactNode
  repairIssues?: OptimizationPlacementIssue[]
}

type DraftCheckStatus = 'idle' | 'checking' | 'stale' | 'checked-valid' | 'checked-invalid'

const VIEW_COMPLEX_TIP_DISMISS_KEY_PREFIX = 'view-complex-tip-dismissed'

export default function SchedulePage({
  data,
  optimizationId,
  density = 'default',
  interactionMode = 'menu',
  enableMobileDirectEditAssist = false,
  footer,
  repairIssues = [],
}: SchedulePageProps = {}) {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [scheduleState, setScheduleState] = useState<ScheduleData | undefined>(data)
  const [baseScheduleState, setBaseScheduleState] = useState<ScheduleData | undefined>(data)
  const [isConstraintDialogOpen, setIsConstraintDialogOpen] = useState(false)
  const [validationResult, setValidationResult] = useState<WorkerConstraintValidationResult | null>(null)
  const [baselineValidationResult, setBaselineValidationResult] = useState<WorkerConstraintValidationResult | null>(null)
  const [isCheckingBaseline, setIsCheckingBaseline] = useState(false)
  const [lastCheckedSignature, setLastCheckedSignature] = useState<string | null>(null)
  const [isTipDismissed, setIsTipDismissed] = useState(false)
  const [isTipDialogOpen, setIsTipDialogOpen] = useState(false)
  const [isQuickActionsDialogOpen, setIsQuickActionsDialogOpen] = useState(false)
  const [returnToQuickActionsAfterConstraint, setReturnToQuickActionsAfterConstraint] = useState(false)
  const [pendingResolvedPlacementIssueIds, setPendingResolvedPlacementIssueIds] = useState<string[]>([])
  const timetableRef = useRef<HTMLDivElement>(null)
  const lastAppliedIncomingSignatureRef = useRef<string | null>(null)
  const awaitingSavedIncomingSignatureRef = useRef<string | null>(null)

  const validateMutation = useValidateWithWorker()
  const bulkSaveMutation = useBulkSaveWithWorker()
  const { data: generalSettings } = useGeneralSettings()
  const incomingDataSignature = useMemo(
    () => getScheduleDataPlacementSignature(data),
    [data],
  )

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = !!document.fullscreenElement
      setIsFullscreen(active)
      if (!active) {
        setZoomLevel(1)
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  useEffect(() => {
    if (!session?.id) {
      setIsTipDismissed(false)
      setIsTipDialogOpen(false)
      return
    }

    const tipState = getTipDialogState(
      VIEW_COMPLEX_TIP_DISMISS_KEY_PREFIX,
      session.id,
      window.localStorage,
    )
    setIsTipDismissed(tipState.isTipDismissed)
    setIsTipDialogOpen(tipState.isTipDialogOpen)
  }, [session?.id, optimizationId])

  const effectiveOptimizationId =
    optimizationId ||
    scheduleState?.schedule.find((entry) => entry._meta?.optimizationId)?._meta?.optimizationId ||
    null

  const roomCodeToIdMap = useMemo(() => {
    const map = new Map<string, string>()
    if (!baseScheduleState) return map
    for (const entry of baseScheduleState.schedule) {
      if (entry.room && entry._meta?.roomId) {
        map.set(entry.room, entry._meta.roomId)
      }
    }
    return map
  }, [baseScheduleState])

  const draftChanges = useMemo(() => {
    if (!scheduleState || !baseScheduleState) return []
    return buildValidateScheduleChanges(baseScheduleState, scheduleState, roomCodeToIdMap)
  }, [baseScheduleState, roomCodeToIdMap, scheduleState])
  const hasScheduleEntries = (scheduleState?.schedule.length ?? 0) > 0

  const hasPendingChanges = draftChanges.length > 0 || pendingResolvedPlacementIssueIds.length > 0
  useUnsavedChangesGuard({ enabled: hasPendingChanges })

  useEffect(() => {
    if (!data) return

    const awaitedSavedSignature = awaitingSavedIncomingSignatureRef.current
    if (awaitedSavedSignature) {
      if (incomingDataSignature !== awaitedSavedSignature) return
      awaitingSavedIncomingSignatureRef.current = null
    }

    if (
      !shouldApplyIncomingScheduleData({
        incomingSignature: incomingDataSignature,
        lastAppliedSignature: lastAppliedIncomingSignatureRef.current,
        hasPendingChanges,
        isSaving: bulkSaveMutation.isPending,
      })
    ) {
      return
    }

    setScheduleState(data)
    setBaseScheduleState(data)
    setValidationResult(null)
    setBaselineValidationResult(null)
    setLastCheckedSignature(null)
    lastAppliedIncomingSignatureRef.current = incomingDataSignature
  }, [data, incomingDataSignature, hasPendingChanges, bulkSaveMutation.isPending])

  const draftSignature = useMemo(() => JSON.stringify(draftChanges), [draftChanges])
  const isCheckedForCurrentDraft = hasPendingChanges && lastCheckedSignature === draftSignature
  const hardViolationCount =
    validationResult?.diff
      ? sumViolationCount(validationResult.diff.addedHardViolations)
      : validationResult?.summary.hardViolationCount ?? 0

  let draftCheckStatus: DraftCheckStatus = 'idle'
  if (validateMutation.isPending) {
    draftCheckStatus = 'checking'
  } else if (hasPendingChanges && !isCheckedForCurrentDraft) {
    draftCheckStatus = 'stale'
  } else if (isCheckedForCurrentDraft && validationResult) {
    draftCheckStatus = validationResult.canSave ? 'checked-valid' : 'checked-invalid'
  }

  const canSaveChanges =
    !!effectiveOptimizationId &&
    hasPendingChanges &&
    isCheckedForCurrentDraft &&
    !!validationResult?.canSave &&
    !bulkSaveMutation.isPending

  const draftStatusLabel =
    draftCheckStatus === 'checking'
      ? 'Checking constraints...'
      : draftCheckStatus === 'checked-valid'
        ? 'Checked: Valid'
        : draftCheckStatus === 'checked-invalid'
          ? `Checked: ${hardViolationCount} Hard Violation`
          : draftCheckStatus === 'stale'
            ? 'Draft Changed (Needs Re-check)'
            : 'No Pending Changes'

  const draftStatusClass =
    draftCheckStatus === 'checked-valid'
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
      : draftCheckStatus === 'checked-invalid'
        ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400'
        : draftCheckStatus === 'checking'
          ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400'
          : hasPendingChanges
            ? 'bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400'
            : 'bg-muted/50 border-border/60 text-muted-foreground'

  const isQuickActionLoading =
    bulkSaveMutation.isPending || validateMutation.isPending || isCheckingBaseline
  const QuickActionIcon = isQuickActionLoading
    ? RefreshCw
    : canSaveChanges
      ? Save
      : hasPendingChanges
        ? AlertTriangle
        : Save
  const quickActionButtonClass = canSaveChanges
    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
    : draftCheckStatus === 'checked-invalid'
      ? 'bg-red-600 text-white hover:bg-red-700'
      : hasPendingChanges
        ? 'bg-blue-600 text-white hover:bg-blue-700'
        : 'border border-border/60 bg-background text-foreground hover:bg-muted'
  const quickActionButtonLabel = isQuickActionLoading
    ? 'Checking or saving schedule changes'
    : canSaveChanges
      ? 'Ready to save changes'
      : hasPendingChanges
        ? 'Draft has pending validation actions'
        : 'Open validation and save actions'

  const modalResult =
    hasPendingChanges && validationResult
      ? validationResult
      : baselineValidationResult ?? validationResult

  const isDraftViolationView = hasPendingChanges && validationResult === modalResult

  const groupedHardViolations = useMemo(() => {
    if (!modalResult) return []
    const source =
      isDraftViolationView
        ? modalResult.diff?.addedHardViolations ?? modalResult.hardViolations
        : modalResult.hardViolations
    return groupViolations(source)
  }, [isDraftViolationView, modalResult])

  const groupedSoftViolations = useMemo(() => {
    if (!modalResult) return []
    const source =
      isDraftViolationView
        ? modalResult.diff?.addedSoftViolations ?? modalResult.softViolations
        : modalResult.softViolations
    return groupViolations(source)
  }, [isDraftViolationView, modalResult])

  const runBaselineCheck = async (silent = false) => {
    if (!effectiveOptimizationId) {
      if (!silent) {
        toast.error('Optimization ID not found for baseline validation')
      }
      return
    }

    setIsCheckingBaseline(true)
    try {
      const result = await validateMutation.mutateAsync({
        optimizationId: effectiveOptimizationId,
        changes: [],
      })
      setBaselineValidationResult(result)
      if (!silent) {
        toast.success(
          `Baseline checked: ${result.summary.hardViolationCount} hard, ${result.summary.softViolationCount} soft violation.`,
        )
      }
    } catch (error) {
      if (!silent) {
        toast.error(error instanceof Error ? error.message : 'Failed to validate baseline constraints')
      }
    } finally {
      setIsCheckingBaseline(false)
    }
  }

  useEffect(() => {
    if (!effectiveOptimizationId || baselineValidationResult || isCheckingBaseline) return
    runBaselineCheck(true)
  }, [effectiveOptimizationId, baselineValidationResult, isCheckingBaseline])

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await timetableRef.current?.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch (error) {
      console.error('Fullscreen error:', error)
    }
  }

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.1, 1.5))
  }

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.1, 0.7))
  }

  const handleResetZoom = () => {
    setZoomLevel(1)
  }

  const handleDismissTip = () => {
    setIsTipDismissed(true)
    setIsTipDialogOpen(false)

    persistTipDismissForSession(
      VIEW_COMPLEX_TIP_DISMISS_KEY_PREFIX,
      session?.id,
      window.localStorage,
    )
  }

  const handleCheckConstraints = async () => {
    if (!effectiveOptimizationId) {
      toast.error('Optimization ID not found for validation')
      return
    }
    if (!hasPendingChanges) {
      await runBaselineCheck()
      return
    }

    try {
      const result = await validateMutation.mutateAsync({
        optimizationId: effectiveOptimizationId,
        changes: draftChanges,
      })

      setValidationResult(result)
      setLastCheckedSignature(draftSignature)

      if (result.canSave) {
        toast.success('Validation completed. No hard constraint violations found.')
      } else {
        const addedHard = result.diff
          ? sumViolationCount(result.diff.addedHardViolations)
          : result.summary.hardViolationCount
        toast.error(`Validation failed: ${addedHard} new hard violation(s) found.`)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to validate constraints')
    }
  }

  const handleDiscardChanges = () => {
    if (!baseScheduleState) return

    setScheduleState(baseScheduleState)
    setPendingResolvedPlacementIssueIds([])
    setValidationResult(null)
    setLastCheckedSignature(null)
    toast.success('Draft changes discarded')
  }

  const handleSaveChanges = async (): Promise<boolean> => {
    if (!effectiveOptimizationId) {
      toast.error('Optimization ID not found for saving changes')
      return false
    }
    if (!canSaveChanges) {
      toast.error('Run constraint validation first and ensure there are no hard violations')
      return false
    }

    try {
      const result = await bulkSaveMutation.mutateAsync({
        optimizationId: effectiveOptimizationId,
        changes: draftChanges,
        resolvedPlacementIssueIds: pendingResolvedPlacementIssueIds,
      })

      const refreshedState = transformSchedulesToScheduleData(result.schedules)
      const refreshedSignature = getScheduleDataPlacementSignature(refreshedState)
      setScheduleState(refreshedState)
      setBaseScheduleState(refreshedState)
      lastAppliedIncomingSignatureRef.current = refreshedSignature
      awaitingSavedIncomingSignatureRef.current = refreshedSignature
      setValidationResult(null)
      setPendingResolvedPlacementIssueIds([])
      setBaselineValidationResult(null)
      setLastCheckedSignature(null)
      toast.success('Schedule changes saved successfully')
      await runBaselineCheck(true)
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save schedule changes')
      return false
    }
  }

  const handleOpenConstraintsFromQuickActions = () => {
    setReturnToQuickActionsAfterConstraint(true)
    setIsQuickActionsDialogOpen(false)
    setIsConstraintDialogOpen(true)
  }

  const handleDiscardFromQuickActions = () => {
    handleDiscardChanges()
    setIsQuickActionsDialogOpen(false)
  }

  const handleSaveFromQuickActions = async () => {
    const didSave = await handleSaveChanges()
    if (didSave) {
      setIsQuickActionsDialogOpen(false)
    }
  }

  const handleConstraintDialogOpenChange = (open: boolean) => {
    setIsConstraintDialogOpen(open)

    if (!open && returnToQuickActionsAfterConstraint) {
      setReturnToQuickActionsAfterConstraint(false)
      setIsQuickActionsDialogOpen(true)
    }
  }

  const handleCloseConstraintDialog = () => {
    handleConstraintDialogOpenChange(false)
  }

  const handleEntrySaveRequest = async (
    currentEntry: ScheduleEntry,
    updatedEntry: ScheduleEntry,
  ): Promise<ScheduleEditSaveResult> => {
    if (!scheduleState || !baseScheduleState) {
      return { ok: false, error: 'Jadwal belum siap untuk diperbarui.' }
    }

    const currentIdentity = getScheduleEntryIdentity(currentEntry)
    const proposedScheduleState: ScheduleData = {
      ...scheduleState,
      schedule: scheduleState.schedule.map((entry) =>
        getScheduleEntryIdentity(entry) === currentIdentity ? updatedEntry : entry,
      ),
    }

    return validateAndApplyScheduleChange({
      baseScheduleState,
      proposedScheduleState,
      effectiveOptimizationId,
      roomCodeToIdMap,
      validateScheduleChangeRequest: validateMutation.mutateAsync,
      applyScheduleState: setScheduleState,
      resetDraftValidationState: () => {
        setValidationResult(null)
        setLastCheckedSignature(null)
      },
    })
  }

  const handleScheduleChangeRequest = async (
    proposedScheduleState: ScheduleData,
    context?: { repairIssueId?: string },
  ): Promise<ScheduleEditSaveResult> => {
    if (!scheduleState || !baseScheduleState) {
      return { ok: false, error: 'Jadwal belum siap untuk diperbarui.' }
    }

    const result = await validateAndApplyScheduleChange({
      baseScheduleState,
      proposedScheduleState,
      effectiveOptimizationId,
      roomCodeToIdMap,
      validateScheduleChangeRequest: validateMutation.mutateAsync,
      applyScheduleState: setScheduleState,
      resetDraftValidationState: () => {
        setValidationResult(null)
        setLastCheckedSignature(null)
      },
    })
    if (result.ok && context?.repairIssueId) {
      setPendingResolvedPlacementIssueIds((current) =>
        current.includes(context.repairIssueId!)
          ? current
          : [...current, context.repairIssueId!],
      )
    }
    return result
  }

  return (
    <>
      <DashboardHeader title="View Detailed Schedule" description="Drag and drop to reschedule courses" />
      <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-8 min-w-0">
        <div className="mx-auto w-full max-w-full min-w-0 space-y-6 overflow-x-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-chart-4/10 border border-chart-4/20">
                <Calendar className="h-5 w-5 text-chart-4" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-foreground">Weekly Schedule</h2>
                <p className="text-sm text-muted-foreground">
                  {generalSettings?.semesterLabel ?? 'Semester Aktif'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={draftStatusClass}>
                {draftStatusLabel}
              </Badge>
              {hasPendingChanges && (
                <Badge variant="outline" className="bg-primary/10 border-primary/20 text-primary">
                  {draftChanges.length} Draft Change{draftChanges.length > 1 ? 's' : ''}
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
            </div>
          </div>

          {!hasScheduleEntries ? (
            <VersionEmptyState
              icon={Calendar}
              title={`Belum ada jadwal untuk ${getActiveSemesterLabel(generalSettings)}`}
              description="Jadwal detail akan muncul setelah semester aktif memiliki hasil optimasi atau data jadwal yang sudah disimpan. Pastikan Anda bekerja pada versi akademik yang benar sebelum mempublikasikan perubahan jadwal."
              semesterLabel={getActiveSemesterLabel(generalSettings)}
              primaryActionLabel="Buka optimization"
              onPrimaryAction={() => {
                void navigate({ to: '/optimization' })
              }}
              settingsLabel="Periksa versi aktif"
            />
          ) : null}

          {hasScheduleEntries ? (
            <div
              ref={timetableRef}
              className={`relative isolate w-full max-w-full min-w-0 ${isFullscreen ? 'h-screen overflow-auto bg-background p-6' : ''}`}
            >
              <Card className={`border-border/60 shadow-sm ${isFullscreen ? 'min-h-full' : ''}`}>
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <CardTitle className="text-lg">Timetable View</CardTitle>
                      <Badge variant="outline" className="hidden md:inline-flex gap-1 bg-muted/40 border-border/60 text-muted-foreground">
                        <MoveHorizontal className="h-3.5 w-3.5" />
                        Scroll inside grid
                      </Badge>
                      {isFullscreen && (
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="sm" onClick={handleZoomOut} className="h-7 px-2 text-xs">
                            -
                          </Button>
                          <span className="text-xs text-muted-foreground min-w-[50px] text-center">
                            {Math.round(zoomLevel * 100)}%
                          </span>
                          <Button variant="outline" size="sm" onClick={handleZoomIn} className="h-7 px-2 text-xs">
                            +
                          </Button>
                          <Button variant="outline" size="sm" onClick={handleResetZoom} className="h-7 px-2 text-xs">
                            Reset
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4">
                      <Button variant="outline" size="sm" onClick={toggleFullscreen} className="gap-2">
                        {isFullscreen ? (
                          <>
                            <Minimize className="h-4 w-4" />
                            Exit Full Screen
                          </>
                        ) : (
                          <>
                            <Maximize className="h-4 w-4" />
                            Full Screen
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 overflow-x-hidden">
                  <ScheduleGridWrapper
                    zoomLevel={isFullscreen ? zoomLevel : 1}
                    data={scheduleState}
                    onDataChange={setScheduleState}
                    density={density}
                    interactionMode={interactionMode}
                    enableMobileDirectEditAssist={enableMobileDirectEditAssist}
                    onEntrySaveRequest={handleEntrySaveRequest}
                    onScheduleChangeRequest={handleScheduleChangeRequest}
                    repairIssues={repairIssues}
                  />
                </CardContent>
              </Card>
            </div>
          ) : null}
          {footer}
        </div>
      </main>

      {hasScheduleEntries ? (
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
              {draftChanges.length}
            </span>
          )}
        </div>
      ) : null}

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
                onClick={() => { void handleCheckConstraints() }}
                disabled={!effectiveOptimizationId || validateMutation.isPending || isCheckingBaseline}
                className="gap-2 justify-start sm:justify-center"
              >
                <RefreshCw className={`h-4 w-4 ${validateMutation.isPending || isCheckingBaseline ? 'animate-spin' : ''}`} />
                {hasPendingChanges ? 'Check Constraints' : 'Check Baseline'}
              </Button>

              <Button onClick={() => { void handleSaveFromQuickActions() }} disabled={!canSaveChanges} className="gap-2 justify-start sm:justify-center">
                {bulkSaveMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {bulkSaveMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="ghost"
                onClick={handleOpenConstraintsFromQuickActions}
                disabled={!modalResult}
                className="gap-2 justify-start sm:justify-center"
              >
                <AlertTriangle className="h-4 w-4" />
                Show Constraints
              </Button>

              <Button
                variant="ghost"
                onClick={handleDiscardFromQuickActions}
                disabled={!hasPendingChanges || bulkSaveMutation.isPending}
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
              Drag and drop course cards to reschedule.
              {interactionMode === 'direct-edit'
                ? ' Double-click a course card to edit time and room. On mobile, double-tap a card or use the three-dot quick edit button. Then run Check Constraints before Save Changes.'
                : ' Click on any card to edit time and room, then run Check Constraints before Save Changes.'}
              {' '}If columns are cut off, scroll horizontally inside the timetable card.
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
                onClick={handleDismissTip}
                className="h-auto p-0 text-xs text-muted-foreground"
              >
                Don&apos;t notify me again
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isConstraintDialogOpen} onOpenChange={handleConstraintDialogOpenChange}>
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-chart-4" />
              Constraint Validation Result
            </DialogTitle>
            <DialogDescription>
              {isDraftViolationView
                ? lastCheckedSignature === draftSignature
                  ? 'Showing violations introduced by the current draft changes.'
                  : 'Draft validation may be stale. Run Check Constraints to refresh.'
                : 'Showing baseline violations for the current saved schedule state.'}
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
                          ? 'No new hard violations from this draft.'
                          : 'No hard violations in the current state.'}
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
                          ? 'No new soft violations from this draft.'
                          : 'No soft violations in the current state.'}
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
              No validation result yet. Run Check Constraints first.
            </div>
          )}

          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={handleCloseConstraintDialog}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
