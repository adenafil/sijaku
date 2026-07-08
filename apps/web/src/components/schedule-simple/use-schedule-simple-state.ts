import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { AlertTriangle, RefreshCw, Save } from 'lucide-react'
import { toast } from 'sonner'

import type { ScheduleEditSaveResult } from '@/components/schedule/schedule-edit.types'
import { validateAndApplyScheduleChange } from '@/components/schedule/schedule-change-request'
import type { ScheduleGridFocusRequest } from '@/components/schedule/schedule-grid'
import {
  getTipDialogState as getSharedTipDialogState,
  persistTipDismissForSession as persistSharedTipDismissForSession,
} from '@/components/schedule/schedule-tip-state'
import {
  groupViolations,
  sumViolationCount,
} from '@/components/schedule/schedule-violations'
import { useBulkSaveWithWorker, useValidateWithWorker } from '@/integrations/api/schedules'
import type {
  ValidateScheduleChange,
  WorkerConstraintValidationResult,
} from '@/integrations/api/schedules'
import { useAuth } from '@/hooks/use-auth'
import { useUnsavedChangesGuard } from '@/hooks/use-unsaved-changes-guard'
import { buildValidateScheduleChanges } from '@/lib/schedule-validation-changes'
import { getScheduleEntryIdentity } from '@/lib/schedule-placement'
import { getProdiLegendItems } from '@/lib/schedule-types'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import type {
  DraftCheckStatus,
  PendingFocusTarget,
  ScheduleSimpleProps,
  ScheduleViewBasis,
  ViewMode,
} from './schedule-simple.types'
import {
  BASIS_LABELS,
  extractUniqueClasses,
  extractUniqueLecturers,
  extractUniqueRooms,
  filterScheduleByBasis,
  getEntryIdentity,
  getNextFindIndex,
  getOrderedFindMatches,
} from './schedule-simple-selectors'
import scheduleDataRaw from '../../../data-contoh.json'

const scheduleData = scheduleDataRaw as ScheduleData
const VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX = 'view-simple-tip-dismissed'

function useScheduleFullscreen() {
  const timetableRef = useRef<HTMLDivElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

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

  return {
    handleResetZoom,
    handleZoomIn,
    handleZoomOut,
    isFullscreen,
    timetableRef,
    toggleFullscreen,
    zoomLevel,
  }
}

function useScheduleTipState(sessionId: string | undefined, optimizationId?: string) {
  const [isTipDismissed, setIsTipDismissed] = useState(false)
  const [isTipDialogOpen, setIsTipDialogOpen] = useState(false)

  useEffect(() => {
    const { isTipDismissed: dismissed, isTipDialogOpen: open } = getSharedTipDialogState(
      VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX,
      sessionId,
      window.localStorage,
    )
    setIsTipDismissed(dismissed)
    setIsTipDialogOpen(open)
  }, [sessionId, optimizationId])

  const handleDismissTip = () => {
    setIsTipDismissed(true)
    setIsTipDialogOpen(false)
    persistSharedTipDismissForSession(
      VIEW_SIMPLE_TIP_DISMISS_KEY_PREFIX,
      sessionId,
      window.localStorage,
    )
  }

  return {
    handleDismissTip,
    isTipDialogOpen,
    isTipDismissed,
    setIsTipDialogOpen,
  }
}

function useScheduleSelectionState(
  scheduleState: ScheduleData,
  initialBasis: ScheduleViewBasis,
  onBasisChange?: (basis: ScheduleViewBasis) => void,
) {
  const [viewBasis, setViewBasis] = useState<ScheduleViewBasis>(initialBasis)
  const [selectedValue, setSelectedValue] = useState<string>('')
  const [viewMode, setViewMode] = useState<ViewMode>('list')

  const selectionOptions = useMemo(() => {
    if (viewBasis === 'lecturer') return extractUniqueLecturers(scheduleState.schedule)
    if (viewBasis === 'room') return extractUniqueRooms(scheduleState.schedule)
    return extractUniqueClasses(scheduleState.schedule)
  }, [scheduleState.schedule, viewBasis])

  useEffect(() => {
    if (selectionOptions.length === 0) {
      if (selectedValue) setSelectedValue('')
      return
    }

    if (!selectedValue || !selectionOptions.includes(selectedValue)) {
      const defaultValue =
        viewBasis === 'class'
          ? selectionOptions.find((item) => item.includes('IF-7A')) ?? selectionOptions[0]
          : selectionOptions[0]
      setSelectedValue(defaultValue)
    }
  }, [selectionOptions, selectedValue, viewBasis])

  useEffect(() => {
    setViewBasis(initialBasis)
  }, [initialBasis])

  const handleBasisChange = (value: string) => {
    const basis = value as ScheduleViewBasis
    setViewBasis(basis)
    onBasisChange?.(basis)
  }

  return {
    handleBasisChange,
    selectedValue,
    selectionOptions,
    setSelectedValue,
    setViewMode,
    setViewBasis,
    viewBasis,
    viewMode,
  }
}

function useScheduleDraftValidation({
  bulkSavePending,
  draftChanges,
  effectiveOptimizationId,
  lastCheckedSignature,
  validationResult,
  validatePending,
}: {
  bulkSavePending: boolean
  draftChanges: ValidateScheduleChange[]
  effectiveOptimizationId: string | null
  lastCheckedSignature: string | null
  validationResult: WorkerConstraintValidationResult | null
  validatePending: boolean
}) {
  const hasPendingChanges = draftChanges.length > 0
  const draftSignature = useMemo(() => JSON.stringify(draftChanges), [draftChanges])
  const isCheckedForCurrentDraft = hasPendingChanges && lastCheckedSignature === draftSignature
  const hardViolationCount =
    validationResult?.diff
      ? sumViolationCount(validationResult.diff.addedHardViolations)
      : validationResult?.summary.hardViolationCount ?? 0

  let draftCheckStatus: DraftCheckStatus = 'idle'
  if (validatePending) {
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
    !bulkSavePending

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

  return {
    canSaveChanges,
    draftCheckStatus,
    draftSignature,
    draftStatusClass,
    draftStatusLabel,
    hardViolationCount,
    hasPendingChanges,
    isCheckedForCurrentDraft,
  }
}

function useScheduleFocusNavigation({
  orderedFindMatches,
  scheduleState,
  selectedValue,
  setSelectedValue,
  timetableRef,
  viewBasis,
  viewMode,
}: {
  orderedFindMatches: ScheduleEntry[]
  scheduleState: ScheduleData
  selectedValue: string
  setSelectedValue: (value: string) => void
  timetableRef: RefObject<HTMLDivElement | null>
  viewBasis: ScheduleViewBasis
  viewMode: ViewMode
}) {
  const [focusedEntryIdentity, setFocusedEntryIdentity] = useState<string | null>(null)
  const [findNextIndex, setFindNextIndex] = useState(0)
  const [gridFocusRequest, setGridFocusRequest] = useState<ScheduleGridFocusRequest | null>(null)
  const [pendingFocusTarget, setPendingFocusTarget] = useState<PendingFocusTarget | null>(null)
  const clearFocusTimeoutRef = useRef<number | null>(null)
  const focusContainerRef = useRef<HTMLDivElement>(null)
  const nextGridFocusRequestIdRef = useRef(0)

  const clearFocusedEntry = useCallback(() => {
    if (clearFocusTimeoutRef.current) {
      window.clearTimeout(clearFocusTimeoutRef.current)
      clearFocusTimeoutRef.current = null
    }
    setFocusedEntryIdentity(null)
  }, [])

  const focusSavedEntry = useCallback(
    (entry: ScheduleEntry) => {
      clearFocusedEntry()

      if (viewBasis === 'room' && selectedValue !== entry.room) {
        setSelectedValue(entry.room)
      }

      setPendingFocusTarget({
        entryIdentity: getEntryIdentity(entry),
        day: entry.timeSlot.day,
        startTime: entry.timeSlot.startTime,
        room: entry.room,
      })

      toast.success(
        `Perubahan tersimpan di ${entry.timeSlot.day}, ${entry.timeSlot.startTime}-${entry.timeSlot.endTime}, ruang ${entry.room}.`,
      )
    },
    [clearFocusedEntry, selectedValue, setSelectedValue, viewBasis],
  )

  useEffect(
    () => () => {
      if (clearFocusTimeoutRef.current) {
        window.clearTimeout(clearFocusTimeoutRef.current)
      }
    },
    [],
  )

  useEffect(() => {
    if (viewMode === 'grid') return
    if (!pendingFocusTarget) return

    const targetEntry = scheduleState.schedule.find(
      (entry) => getEntryIdentity(entry) === pendingFocusTarget.entryIdentity,
    )
    if (!targetEntry) {
      setPendingFocusTarget(null)
      return
    }
    if (
      targetEntry.timeSlot.day !== pendingFocusTarget.day ||
      targetEntry.timeSlot.startTime !== pendingFocusTarget.startTime ||
      targetEntry.room !== pendingFocusTarget.room
    ) {
      return
    }

    const root = focusContainerRef.current
    if (!root) return

    const primaryGridTarget = root.querySelector<HTMLElement>(
      `[data-entry-identity="${pendingFocusTarget.entryIdentity}"][data-entry-segment-index="0"]`,
    )
    const fallbackGridTarget = root.querySelector<HTMLElement>(
      `[data-entry-identity="${pendingFocusTarget.entryIdentity}"]`,
    )
    const listTarget = root.querySelector<HTMLElement>(
      `[data-list-entry-identity="${pendingFocusTarget.entryIdentity}"]`,
    )

    const targetElement = primaryGridTarget ?? fallbackGridTarget ?? listTarget
    if (!targetElement) return

    targetElement.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'center',
    })

    setFocusedEntryIdentity(pendingFocusTarget.entryIdentity)
    setPendingFocusTarget(null)

    if (clearFocusTimeoutRef.current) {
      window.clearTimeout(clearFocusTimeoutRef.current)
    }
    clearFocusTimeoutRef.current = window.setTimeout(() => {
      setFocusedEntryIdentity(null)
      clearFocusTimeoutRef.current = null
    }, 2500)
  }, [pendingFocusTarget, scheduleState.schedule, viewMode])

  const handleFindNext = useCallback(() => {
    if (orderedFindMatches.length === 0) return

    const targetEntry = orderedFindMatches[findNextIndex]
    if (!targetEntry) return

    clearFocusedEntry()
    setGridFocusRequest({
      requestId: nextGridFocusRequestIdRef.current + 1,
      entryIdentity: getEntryIdentity(targetEntry),
      day: targetEntry.timeSlot.day,
      startTime: targetEntry.timeSlot.startTime,
      room: targetEntry.room,
    })
    nextGridFocusRequestIdRef.current += 1
    setFindNextIndex((current) => getNextFindIndex(current, orderedFindMatches.length))
  }, [clearFocusedEntry, findNextIndex, orderedFindMatches])

  const nextFindPositionLabel =
    orderedFindMatches.length > 0 ? `${findNextIndex + 1}/${orderedFindMatches.length}` : null

  useEffect(() => {
    setFindNextIndex(0)
    setGridFocusRequest(null)
  }, [orderedFindMatches, scheduleState.schedule, selectedValue, viewBasis, viewMode])

  const resetFocusState = useCallback(() => {
    setPendingFocusTarget(null)
    setFocusedEntryIdentity(null)
  }, [])

  const setFocusContainerElement = useCallback((node: HTMLDivElement | null) => {
    timetableRef.current = node
    focusContainerRef.current = node
  }, [timetableRef])

  return {
    focusedEntryIdentity,
    focusSavedEntry,
    gridFocusRequest,
    handleFindNext,
    nextFindPositionLabel,
    resetFocusState,
    setFocusContainerElement,
    setGridFocusRequest,
  }
}

/**
 * Coordinates schedule selector, draft validation, save, fullscreen, and focus
 * state so the page component can stay focused on rendering.
 */
export function useScheduleSimpleState({
  data,
  optimizationId,
  initialBasis = 'class',
  onBasisChange,
}: ScheduleSimpleProps) {
  const { session } = useAuth()
  const [scheduleState, setScheduleState] = useState<ScheduleData>(data ?? scheduleData)
  const [baseScheduleState, setBaseScheduleState] = useState<ScheduleData>(data ?? scheduleData)
  const [editingEntry, setEditingEntry] = useState<ScheduleEntry | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isConstraintDialogOpen, setIsConstraintDialogOpen] = useState(false)
  const [isQuickActionsDialogOpen, setIsQuickActionsDialogOpen] = useState(false)
  const [returnToQuickActionsAfterConstraint, setReturnToQuickActionsAfterConstraint] = useState(false)
  const [validationResult, setValidationResult] =
    useState<WorkerConstraintValidationResult | null>(null)
  const [baselineValidationResult, setBaselineValidationResult] =
    useState<WorkerConstraintValidationResult | null>(null)
  const [isCheckingBaseline, setIsCheckingBaseline] = useState(false)
  const [lastCheckedSignature, setLastCheckedSignature] = useState<string | null>(null)
  const [pendingResolvedPlacementIssueIds, setPendingResolvedPlacementIssueIds] = useState<string[]>([])
  const validateMutation = useValidateWithWorker()
  const bulkSaveMutation = useBulkSaveWithWorker()
  const prodiLegendItems = useMemo(() => getProdiLegendItems(), [])
  const {
    handleResetZoom,
    handleZoomIn,
    handleZoomOut,
    isFullscreen,
    timetableRef,
    toggleFullscreen,
    zoomLevel,
  } = useScheduleFullscreen()
  const {
    handleDismissTip,
    isTipDialogOpen,
    isTipDismissed,
    setIsTipDialogOpen,
  } = useScheduleTipState(session?.id, optimizationId)
  const {
    handleBasisChange,
    selectedValue,
    selectionOptions,
    setSelectedValue,
    setViewMode,
    viewBasis,
    viewMode,
  } = useScheduleSelectionState(scheduleState, initialBasis, onBasisChange)

  useEffect(() => {
    if (data) {
      setScheduleState(data)
      setBaseScheduleState(data)
      setValidationResult(null)
      setBaselineValidationResult(null)
      setLastCheckedSignature(null)
    }
  }, [data])

  const filteredSchedule = useMemo(() => {
    return filterScheduleByBasis(scheduleState.schedule, viewBasis, selectedValue)
  }, [scheduleState.schedule, selectedValue, viewBasis])

  const highlightedEntryIdentities = useMemo(
    () => new Set(filteredSchedule.map((entry) => getScheduleEntryIdentity(entry))),
    [filteredSchedule],
  )

  const orderedFindMatches = useMemo(
    () => getOrderedFindMatches(filteredSchedule),
    [filteredSchedule],
  )

  const {
    focusedEntryIdentity,
    focusSavedEntry,
    gridFocusRequest,
    handleFindNext,
    nextFindPositionLabel,
    resetFocusState,
    setFocusContainerElement,
  } = useScheduleFocusNavigation({
    orderedFindMatches,
    scheduleState,
    selectedValue,
    setSelectedValue,
    timetableRef,
    viewBasis,
    viewMode,
  })

  useEffect(() => {
    if (data) resetFocusState()
  }, [data, resetFocusState])

  const pageTitle = viewBasis === 'class'
    ? 'View Schedules Based on Class'
    : viewBasis === 'lecturer'
      ? 'View Schedules Based on Lecturer'
      : 'View Schedules Based on Room'

  const viewDescription = selectedValue
    ? viewMode === 'grid'
      ? `Highlighting ${BASIS_LABELS[viewBasis].toLowerCase()} ${selectedValue}. Semua jadwal tetap terlihat untuk swap fleksibel.`
      : `Viewing schedule for ${BASIS_LABELS[viewBasis].toLowerCase()} ${selectedValue}`
    : `Select a ${BASIS_LABELS[viewBasis].toLowerCase()} to view schedule`

  const entriesByDay = useMemo(() => {
    const grouped: Record<string, ScheduleEntry[]> = {}
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    days.forEach((day) => {
      grouped[day] = filteredSchedule
        .filter((entry) => entry.timeSlot.day === day)
        .sort((a, b) => a.timeSlot.startTime.localeCompare(b.timeSlot.startTime))
    })
    return grouped
  }, [filteredSchedule])

  const rooms = useMemo(() => {
    return Array.from(new Set(scheduleState.schedule.map((entry) => entry.room))).sort()
  }, [scheduleState.schedule])

  const roomCodeToIdMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const entry of baseScheduleState.schedule) {
      if (entry.room && entry._meta?.roomId) {
        map.set(entry.room, entry._meta.roomId)
      }
    }
    return map
  }, [baseScheduleState.schedule])

  const effectiveOptimizationId =
    optimizationId ||
    scheduleState.schedule.find((entry) => entry._meta?.optimizationId)?._meta?.optimizationId ||
    null

  const draftChanges = useMemo<ValidateScheduleChange[]>(() => {
    return buildValidateScheduleChanges(baseScheduleState, scheduleState, roomCodeToIdMap)
  }, [baseScheduleState, roomCodeToIdMap, scheduleState])

  const {
    canSaveChanges,
    draftCheckStatus,
    draftSignature,
    draftStatusClass,
    draftStatusLabel,
    hardViolationCount,
    hasPendingChanges,
  } = useScheduleDraftValidation({
    bulkSavePending: bulkSaveMutation.isPending,
    draftChanges,
    effectiveOptimizationId,
    lastCheckedSignature,
    validationResult,
    validatePending: validateMutation.isPending,
  })
  useUnsavedChangesGuard({ enabled: hasPendingChanges })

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

  const handleEdit = useCallback((entry: ScheduleEntry) => {
    setEditingEntry(entry)
    setIsEditOpen(true)
  }, [])

  const handleCardEditRequest = useCallback((entry: ScheduleEntry) => {
    handleEdit(entry)
  }, [handleEdit])

  const saveDraftEntryChange = useCallback(async (
    currentEntry: ScheduleEntry,
    updatedEntry: ScheduleEntry,
  ): Promise<ScheduleEditSaveResult> => {
    const isNoopUpdate =
      currentEntry.timeSlot.day === updatedEntry.timeSlot.day &&
      currentEntry.timeSlot.startTime === updatedEntry.timeSlot.startTime &&
      currentEntry.timeSlot.endTime === updatedEntry.timeSlot.endTime &&
      currentEntry.room === updatedEntry.room

    if (isNoopUpdate) {
      return { ok: true }
    }

    const currentIdentity = getEntryIdentity(currentEntry)

    const proposedScheduleState: ScheduleData = {
      ...scheduleState,
      schedule: scheduleState.schedule.map((entry) =>
        getEntryIdentity(entry) === currentIdentity ? updatedEntry : entry,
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
        setBaselineValidationResult(null)
        setLastCheckedSignature(null)
      },
    })
  }, [baseScheduleState, effectiveOptimizationId, roomCodeToIdMap, scheduleState, validateMutation])

  const handleGridEntrySaveRequest = useCallback(async (
    currentEntry: ScheduleEntry,
    updatedEntry: ScheduleEntry,
  ): Promise<ScheduleEditSaveResult> => {
    return saveDraftEntryChange(currentEntry, updatedEntry)
  }, [saveDraftEntryChange])

  const handleScheduleChangeRequest = useCallback(async (
    proposedScheduleState: ScheduleData,
    context?: { repairIssueId?: string },
  ): Promise<ScheduleEditSaveResult> => {
    const result = await validateAndApplyScheduleChange({
      baseScheduleState,
      proposedScheduleState,
      effectiveOptimizationId,
      roomCodeToIdMap,
      validateScheduleChangeRequest: validateMutation.mutateAsync,
      applyScheduleState: setScheduleState,
      resetDraftValidationState: () => {
        setValidationResult(null)
        setBaselineValidationResult(null)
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
  }, [baseScheduleState, effectiveOptimizationId, roomCodeToIdMap, validateMutation])

  const handleSave = async (updatedEntry: ScheduleEntry): Promise<ScheduleEditSaveResult> => {
    if (!editingEntry) {
      return { ok: false, error: 'Jadwal yang sedang diedit tidak ditemukan.' }
    }

    const result = await saveDraftEntryChange(editingEntry, updatedEntry)
    if (!result.ok) return result
    if (result.warning) {
      toast.warning(result.warning)
    }

    setEditingEntry(null)
    focusSavedEntry(updatedEntry)
    return result
  }

  const runBaselineCheck = async (silent = false) => {
    if (!effectiveOptimizationId) {
      if (!silent) {
        toast.error('Optimization ID tidak ditemukan untuk baseline validation')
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
        toast.error(error instanceof Error ? error.message : 'Gagal validasi baseline constraints')
      }
    } finally {
      setIsCheckingBaseline(false)
    }
  }

  useEffect(() => {
    if (!effectiveOptimizationId || baselineValidationResult || isCheckingBaseline) return
    void runBaselineCheck(true)
  }, [effectiveOptimizationId, baselineValidationResult, isCheckingBaseline])

  const handleCheckConstraints = async () => {
    if (!effectiveOptimizationId) {
      toast.error('Optimization ID tidak ditemukan untuk validasi')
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
        toast.success('Validasi selesai. Tidak ada hard constraint violation.')
      } else {
        toast.error(
          `Validasi gagal: ${result.summary.hardViolationCount} hard violation ditemukan.`,
        )
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal validasi constraints')
    }
  }

  const handleDiscardChanges = () => {
    setScheduleState(baseScheduleState)
    setPendingResolvedPlacementIssueIds([])
    setValidationResult(null)
    setLastCheckedSignature(null)
    toast.success('Perubahan draft dibatalkan')
  }

  const handleSaveChanges = async (): Promise<boolean> => {
    if (!effectiveOptimizationId) {
      toast.error('Optimization ID tidak ditemukan untuk menyimpan perubahan')
      return false
    }

    if (!canSaveChanges) {
      toast.error('Periksa constraint terlebih dahulu dan pastikan tidak ada hard violation')
      return false
    }

    try {
      await bulkSaveMutation.mutateAsync({
        optimizationId: effectiveOptimizationId,
        changes: draftChanges,
        resolvedPlacementIssueIds: pendingResolvedPlacementIssueIds,
      })

      setBaseScheduleState(scheduleState)
      setValidationResult(null)
      setBaselineValidationResult(null)
      setPendingResolvedPlacementIssueIds([])
      setLastCheckedSignature(null)
      toast.success('Perubahan jadwal berhasil disimpan')
      await runBaselineCheck(true)
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menyimpan perubahan jadwal')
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

  return {
    baselineValidationResult,
    bulkSaveMutation,
    canSaveChanges,
    draftChanges,
    draftSignature,
    draftStatusClass,
    draftStatusLabel,
    effectiveOptimizationId,
    entriesByDay,
    editingEntry,
    filteredSchedule,
    focusedEntryIdentity,
    gridFocusRequest,
    groupedHardViolations,
    groupedSoftViolations,
    handleBasisChange,
    handleCardEditRequest,
    handleCheckConstraints,
    handleConstraintDialogOpenChange,
    handleDismissTip,
    handleDiscardFromQuickActions,
    handleFindNext,
    handleGridEntrySaveRequest,
    handleOpenConstraintsFromQuickActions,
    handleResetZoom,
    handleSave,
    handleSaveFromQuickActions,
    handleScheduleChangeRequest,
    handleZoomIn,
    handleZoomOut,
    hardViolationCount,
    hasPendingChanges,
    highlightedEntryIdentities,
    isCheckingBaseline,
    isConstraintDialogOpen,
    isDraftViolationView,
    isEditOpen,
    isFullscreen,
    isQuickActionLoading,
    isQuickActionsDialogOpen,
    isTipDialogOpen,
    isTipDismissed,
    lastCheckedSignature,
    modalResult,
    nextFindPositionLabel,
    orderedFindMatches,
    pageTitle,
    prodiLegendItems,
    QuickActionIcon,
    quickActionButtonClass,
    quickActionButtonLabel,
    rooms,
    scheduleState,
    selectedValue,
    selectionOptions,
    setFocusContainerElement,
    setIsEditOpen,
    setIsQuickActionsDialogOpen,
    setIsTipDialogOpen,
    setScheduleState,
    setSelectedValue,
    setViewMode,
    timetableRef,
    toggleFullscreen,
    validateMutation,
    validationResult,
    viewBasis,
    viewDescription,
    viewMode,
    zoomLevel,
  }
}
