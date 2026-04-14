'use client'

import { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core'
import {
  AlertTriangle,
  Calendar,
  Grid3X3,
  Info,
  List,
  MapPin,
  Maximize,
  Minimize,
  RefreshCw,
  RotateCcw,
  Save,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'

import { DashboardHeader } from '@/components/dashboard-header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScheduleCard } from '@/components/schedule/schedule-card'
import type { ScheduleEditSaveResult } from '@/components/schedule/schedule-edit.types'
import { ScheduleEditSheet } from '@/components/schedule/schedule-edit-sheet'
import { DroppableCell } from '@/components/schedule/droppable-cell'
import { DraggableCard } from '@/components/schedule/draggable-card'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import { DAYS, TIME_SLOTS, getProdiColor } from '@/lib/schedule-types'
import {
  calculateEndTimeWithBreaks,
  isBreakRange,
  isBreakStartTime,
  isTimeInsideBreak,
  splitEntryIntoNonBreakSegments,
} from '@/lib/break-times'
import { useBulkSaveWithWorker, useValidateWithWorker } from '@/integrations/api/schedules'
import type {
  ValidateScheduleChange,
  WorkerConstraintValidationResult,
  WorkerViolation,
} from '@/integrations/api/schedules'
import { buildValidateScheduleChanges } from '@/lib/schedule-validation-changes'
import scheduleDataRaw from '../../data-contoh.json'

const scheduleData = scheduleDataRaw as ScheduleData

type ViewMode = 'grid' | 'list'
type ScheduleViewBasis = 'class' | 'lecturer' | 'room'

interface ScheduleSimpleProps {
  data?: ScheduleData
  optimizationId?: string
  initialBasis?: ScheduleViewBasis
  onBasisChange?: (basis: ScheduleViewBasis) => void
}

type DraftCheckStatus = 'idle' | 'checking' | 'stale' | 'checked-valid' | 'checked-invalid'

type GroupedViolation = {
  name: string
  count: number
  descriptions: string[]
}

export interface ScheduleSimpleSegment {
  segmentId: string
  entryIdentity: string
  sourceEntry: ScheduleEntry
  day: string
  startTime: string
  endTime: string
  segmentIndex: number
  segmentCount: number
  isContinuation: boolean
}

const SEGMENT_ID_SEPARATOR = '::segment::'

export function isBreakDropTargetTime(startTime: string): boolean {
  return isBreakStartTime(startTime) || isTimeInsideBreak(startTime)
}

const fullDayLabels: Record<string, string> = {
  Monday: 'Senin',
  Tuesday: 'Selasa',
  Wednesday: 'Rabu',
  Thursday: 'Kamis',
  Friday: 'Jumat',
  Saturday: 'Sabtu',
}

const BASIS_LABELS: Record<ScheduleViewBasis, string> = {
  class: 'Class',
  lecturer: 'Lecturer',
  room: 'Room',
}

function getEntryIdentity(entry: ScheduleEntry): string {
  return (
    entry._meta?.scheduleId ??
    `${entry.classId}-${entry.class}-${entry.timeSlot.day}-${entry.timeSlot.startTime}-${entry.room}`
  )
}

function getEntryIdentityFromDragId(dragId: string): string {
  const [entryIdentity] = dragId.split(SEGMENT_ID_SEPARATOR)
  return entryIdentity
}

export function buildScheduleSimpleSegments(entries: ScheduleEntry[]): ScheduleSimpleSegment[] {
  return entries.flatMap((entry) => {
    const entryIdentity = getEntryIdentity(entry)
    const segments = splitEntryIntoNonBreakSegments(entry, TIME_SLOTS)
    return segments.map((segment, index) => ({
      segmentId: `${entryIdentity}${SEGMENT_ID_SEPARATOR}${segment.startTime}-${segment.endTime}`,
      entryIdentity,
      sourceEntry: entry,
      day: entry.timeSlot.day,
      startTime: segment.startTime,
      endTime: segment.endTime,
      segmentIndex: index,
      segmentCount: segments.length,
      isContinuation: index > 0,
    }))
  })
}

function startTimeToSlot(startTime: string): number {
  const slot = TIME_SLOTS.find((it) => it.start === startTime)
  return slot ? TIME_SLOTS.indexOf(slot) + 1 : 1
}

function groupViolations(items: WorkerViolation[]): GroupedViolation[] {
  const grouped = new Map<string, { count: number; descriptions: Set<string> }>()

  for (const item of items) {
    const increment = item.count ?? 1
    const bucket = grouped.get(item.constraintName)
    if (bucket) {
      bucket.count += increment
      if (bucket.descriptions.size < 3 && item.description) {
        bucket.descriptions.add(item.description)
      }
    } else {
      const descriptions = new Set<string>()
      if (item.description) descriptions.add(item.description)
      grouped.set(item.constraintName, {
        count: increment,
        descriptions,
      })
    }
  }

  return Array.from(grouped.entries())
    .map(([name, value]) => ({
      name,
      count: value.count,
      descriptions: Array.from(value.descriptions),
    }))
    .sort((a, b) => b.count - a.count)
}

function sumViolationCount(items: WorkerViolation[]): number {
  return items.reduce((total, item) => total + (item.count ?? 1), 0)
}

function extractUniqueClasses(schedule: ScheduleEntry[]): string[] {
  const classSet = new Set<string>()

  schedule.forEach((entry) => {
    const classes = entry.class.split(',').map((item) => item.trim())
    classes.forEach((cls) => {
      if (cls) classSet.add(cls)
    })
  })

  return Array.from(classSet).sort()
}

function extractUniqueLecturers(schedule: ScheduleEntry[]): string[] {
  const lecturerSet = new Set<string>()

  schedule.forEach((entry) => {
    entry.lecturers
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((lecturer) => lecturerSet.add(lecturer))
  })

  return Array.from(lecturerSet).sort()
}

function extractUniqueRooms(schedule: ScheduleEntry[]): string[] {
  return Array.from(
    new Set(
      schedule
        .map((entry) => entry.room.trim())
        .filter(Boolean),
    ),
  ).sort()
}

function filterScheduleByBasis(
  schedule: ScheduleEntry[],
  basis: ScheduleViewBasis,
  selectedValue: string,
): ScheduleEntry[] {
  if (!selectedValue) return []

  if (basis === 'lecturer') {
    return schedule.filter((entry) => entry.lecturers.includes(selectedValue))
  }

  if (basis === 'room') {
    return schedule.filter((entry) => entry.room === selectedValue)
  }

  return schedule.filter((entry) => {
    const classes = entry.class.split(',').map((item) => item.trim())
    return classes.includes(selectedValue)
  })
}

// Helper to convert time string to minutes
const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// Calculate row span based on start and end time
const calculateRowSpan = (startTime: string, endTime: string) => {
  const startMinutes = timeToMinutes(startTime)
  const endMinutes = timeToMinutes(endTime)
  const durationMinutes = endMinutes - startMinutes
  return Math.max(1, Math.ceil(durationMinutes / 50))
}

export function ScheduleSimple({
  data,
  optimizationId,
  initialBasis = 'class',
  onBasisChange,
}: ScheduleSimpleProps = {}) {
  const [viewBasis, setViewBasis] = useState<ScheduleViewBasis>(initialBasis)
  const [selectedValue, setSelectedValue] = useState<string>('')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const timetableRef = useRef<HTMLDivElement>(null)
  const [scheduleState, setScheduleState] = useState<ScheduleData>(data ?? scheduleData)
  const [baseScheduleState, setBaseScheduleState] = useState<ScheduleData>(data ?? scheduleData)
  const [editingEntry, setEditingEntry] = useState<ScheduleEntry | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [activeEntry, setActiveEntry] = useState<ScheduleEntry | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [isConstraintDialogOpen, setIsConstraintDialogOpen] = useState(false)
  const [isQuickActionsDialogOpen, setIsQuickActionsDialogOpen] = useState(false)
  const [returnToQuickActionsAfterConstraint, setReturnToQuickActionsAfterConstraint] = useState(false)
  const [validationResult, setValidationResult] = useState<WorkerConstraintValidationResult | null>(null)
  const [baselineValidationResult, setBaselineValidationResult] = useState<WorkerConstraintValidationResult | null>(null)
  const [isCheckingBaseline, setIsCheckingBaseline] = useState(false)
  const [lastCheckedSignature, setLastCheckedSignature] = useState<string | null>(null)
  const [focusedEntryIdentity, setFocusedEntryIdentity] = useState<string | null>(null)
  const [pendingFocusTarget, setPendingFocusTarget] = useState<{
    entryIdentity: string
    day: string
    startTime: string
    room: string
  } | null>(null)
  const clearFocusTimeoutRef = useRef<number | null>(null)
  const focusContainerRef = useRef<HTMLDivElement>(null)

  const validateMutation = useValidateWithWorker()
  const bulkSaveMutation = useBulkSaveWithWorker()

  // Sync state when external data changes
  useEffect(() => {
    if (data) {
      setScheduleState(data)
      setBaseScheduleState(data)
      setValidationResult(null)
      setBaselineValidationResult(null)
      setLastCheckedSignature(null)
      setPendingFocusTarget(null)
      setFocusedEntryIdentity(null)
    }
  }, [data])

  // Track fullscreen state
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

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

  // Sync basis when route search parameter changes
  useEffect(() => {
    setViewBasis(initialBasis)
  }, [initialBasis])

  // Filter schedule by selected selector value
  const filteredSchedule = useMemo(() => {
    return filterScheduleByBasis(scheduleState.schedule, viewBasis, selectedValue)
  }, [scheduleState.schedule, selectedValue, viewBasis])

  const gridSegments = useMemo(() => buildScheduleSimpleSegments(filteredSchedule), [filteredSchedule])

  const segmentByStartKey = useMemo(() => {
    const map = new Map<string, ScheduleSimpleSegment>()
    for (const segment of gridSegments) {
      map.set(`${segment.day}|${segment.startTime}`, segment)
    }
    return map
  }, [gridSegments])

  const occupantByCellKey = useMemo(() => {
    const map = new Map<string, ScheduleSimpleSegment>()

    for (const segment of gridSegments) {
      for (const slot of TIME_SLOTS) {
        if (isBreakRange(slot.start, slot.end)) continue
        if (slot.start <= segment.startTime || slot.start >= segment.endTime) continue
        map.set(`${segment.day}|${slot.start}`, segment)
      }
    }

    return map
  }, [gridSegments])

  const pageTitle = viewBasis === 'class'
    ? 'View Schedules Based on Class'
    : viewBasis === 'lecturer'
      ? 'View Schedules Based on Lecturer'
      : 'View Schedules Based on Room'

  const viewDescription = selectedValue
    ? `Viewing schedule for ${BASIS_LABELS[viewBasis].toLowerCase()} ${selectedValue}`
    : `Select a ${BASIS_LABELS[viewBasis].toLowerCase()} to view schedule`

  // Group entries by day for list view
  const entriesByDay = useMemo(() => {
    const grouped: Record<string, ScheduleEntry[]> = {}
    DAYS.forEach((day) => {
      grouped[day] = filteredSchedule
        .filter((entry) => entry.timeSlot.day === day)
        .sort((a, b) => a.timeSlot.startTime.localeCompare(b.timeSlot.startTime))
    })
    return grouped
  }, [filteredSchedule])

  // Get unique rooms for edit sheet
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

  const hasPendingChanges = draftChanges.length > 0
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

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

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
    [clearFocusedEntry, selectedValue, viewBasis],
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
  }, [pendingFocusTarget, scheduleState.schedule])

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const activeId = String(active.id)
    const entryIdentity = getEntryIdentityFromDragId(activeId)
    const entry = filteredSchedule.find(
      (e) => getEntryIdentity(e) === entryIdentity
    )
    setActiveEntry(entry || null)
  }

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveEntry(null)

      if (!over) return

      const activeId = String(active.id)
      const activeEntryIdentity = getEntryIdentityFromDragId(activeId)
      const overId = String(over.id)

      // Parse the over ID to get day and time slot
      const [targetDay, targetTime] = overId.split('|')
      if (!targetDay || !targetTime) return

      if (isBreakDropTargetTime(targetTime)) {
        toast.error('Tidak bisa memindahkan jadwal ke slot istirahat')
        return
      }

      // Find the dragged entry
      const entryIndex = scheduleState.schedule.findIndex(
        (e) => getEntryIdentity(e) === activeEntryIdentity
      )
      if (entryIndex === -1) return

      const entry = scheduleState.schedule[entryIndex]

      if (entry.timeSlot.day === targetDay && entry.timeSlot.startTime === targetTime) {
        return
      }

      const { endTime: newEndTime } = calculateEndTimeWithBreaks(targetTime, entry.sks)

      // Update the schedule
      const updatedSchedule = [...scheduleState.schedule]
      updatedSchedule[entryIndex] = {
        ...entry,
        timeSlot: {
          ...entry.timeSlot,
          day: targetDay,
          period: startTimeToSlot(targetTime),
          startTime: targetTime,
          endTime: newEndTime,
        },
      }

      setScheduleState({
        ...scheduleState,
        schedule: updatedSchedule,
      })
    },
    [scheduleState]
  )

  const handleEdit = (entry: ScheduleEntry) => {
    setEditingEntry(entry)
    setIsEditOpen(true)
  }

  const handleDelete = (entry: ScheduleEntry) => {
    const identity = getEntryIdentity(entry)
    setScheduleState({
      ...scheduleState,
      schedule: scheduleState.schedule.filter(
        (e) => getEntryIdentity(e) !== identity
      ),
    })
  }

  const handleSave = async (updatedEntry: ScheduleEntry): Promise<ScheduleEditSaveResult> => {
    if (!editingEntry) {
      return { ok: false, error: 'Jadwal yang sedang diedit tidak ditemukan.' }
    }

    const isNoopUpdate =
      editingEntry.timeSlot.day === updatedEntry.timeSlot.day &&
      editingEntry.timeSlot.startTime === updatedEntry.timeSlot.startTime &&
      editingEntry.timeSlot.endTime === updatedEntry.timeSlot.endTime &&
      editingEntry.room === updatedEntry.room

    if (isNoopUpdate) {
      setEditingEntry(null)
      return { ok: true }
    }

    if (!effectiveOptimizationId) {
      return { ok: false, error: 'Optimization ID tidak ditemukan untuk memvalidasi perubahan.' }
    }

    const editingIdentity = getEntryIdentity(editingEntry)

    const proposedScheduleState: ScheduleData = {
      ...scheduleState,
      schedule: scheduleState.schedule.map((e) =>
        getEntryIdentity(e) === editingIdentity
          ? updatedEntry
          : e
      ),
    }

    try {
      const result = await validateMutation.mutateAsync({
        optimizationId: effectiveOptimizationId,
        changes: buildValidateScheduleChanges(baseScheduleState, proposedScheduleState, roomCodeToIdMap),
      })

      if (!result.canSave) {
        return {
          ok: false,
          error: 'Perubahan ini menimbulkan hard constraint violation. Pilih slot lain lalu coba lagi.',
        }
      }

      setScheduleState(proposedScheduleState)
      setValidationResult(null)
      setBaselineValidationResult(null)
      setLastCheckedSignature(null)
      setEditingEntry(null)
      focusSavedEntry(updatedEntry)

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Gagal memvalidasi perubahan jadwal.',
      }
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      })

      setBaseScheduleState(scheduleState)
      setValidationResult(null)
      setBaselineValidationResult(null)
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

  const handleBasisChange = (value: string) => {
    const basis = value as ScheduleViewBasis
    setViewBasis(basis)
    onBasisChange?.(basis)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <>
          <DashboardHeader
            title={pageTitle}
            description="Schedule view with drag and drop editing"
          />
          <main className="flex-1 overflow-auto p-4 md:p-6 lg:p-8">
            <div className="mx-auto max-w-full space-y-6">
              {/* Page Header */}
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
                
                <div className="flex items-center gap-3">
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5" />
                    {viewMode === 'grid' ? 'Edit Mode' : 'View Mode'}
                  </Badge>
                </div>
              </div>

              {/* Controls Bar */}
              <Card className="border-border/60">
                <CardContent className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4">
                      {/* Basis Selector */}
                      <Select value={viewBasis} onValueChange={handleBasisChange}>
                        <SelectTrigger className="w-[220px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="class">Based on Class</SelectItem>
                          <SelectItem value="lecturer">Based on Lecturer</SelectItem>
                          <SelectItem value="room">Based on Room</SelectItem>
                        </SelectContent>
                      </Select>

                      {/* Value Selector */}
                      <Select value={selectedValue} onValueChange={setSelectedValue}>
                        <SelectTrigger className="w-[200px]">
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

                      {/* View Mode Toggle */}
                      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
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

                    <div className="flex items-center gap-2">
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

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={toggleFullscreen}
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

              {/* Info Banner */}
              <Card className="border-border/60 bg-muted/30">
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <div className="p-1.5 rounded-lg bg-primary/10 mt-0.5">
                      <Info className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Tip:</span>{' '}
                        {viewMode === 'grid' 
                          ? 'Drag and drop course cards to reschedule to different days or times. Click on any card to edit details.'
                          : 'List view shows all schedules grouped by day. Switch to Grid view to edit with drag and drop.'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Schedule Content */}
              <div
                ref={(node) => {
                  timetableRef.current = node
                  focusContainerRef.current = node
                }}
                className={`relative ${isFullscreen ? 'h-screen w-screen overflow-auto bg-background p-6' : ''}`}
              >
                <Card className={`border-border/60 shadow-sm ${isFullscreen ? 'min-h-full' : ''}`}>
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <CardTitle className="text-lg">
                          {selectedValue ? `${selectedValue} Schedule` : `Select ${BASIS_LABELS[viewBasis]}`}
                        </CardTitle>
                        {isFullscreen && viewMode === 'grid' && (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleZoomOut}
                              className="h-7 px-2 text-xs"
                            >
                              −
                            </Button>
                            <span className="text-xs text-muted-foreground min-w-[50px] text-center">
                              {Math.round(zoomLevel * 100)}%
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleZoomIn}
                              className="h-7 px-2 text-xs"
                            >
                              +
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleResetZoom}
                              className="h-7 px-2 text-xs"
                            >
                              Reset
                            </Button>
                          </div>
                        )}
                      </div>
                      <Badge variant="secondary">
                        {filteredSchedule.length} Entries
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {viewMode === 'grid' ? (
                      /* Grid View with DnD */
                      <div 
                        className="overflow-x-auto"
                        style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top left' }}
                      >
                      <div className="min-w-[900px]">
                        <div className="grid grid-cols-7 gap-1">
                          {/* Header */}
                          <div className="p-2 text-xs font-medium text-muted-foreground sticky left-0 bg-card z-10">
                            Jam
                          </div>
                          {DAYS.map((day) => (
                            <div
                              key={day}
                              className="p-2 text-center text-xs font-medium text-muted-foreground bg-muted/50 rounded-t-md"
                            >
                              {fullDayLabels[day]}
                            </div>
                          ))}

                          {/* Time slots */}
                          {TIME_SLOTS.map((slot) => (
                            <div key={`row-${slot.start}`} className="contents">
                              <div className="flex items-center p-2 text-xs text-muted-foreground sticky left-0 bg-card z-10 border-r">
                                {slot.start}
                              </div>
                              {DAYS.map((day) => {
                                const key = `${day}|${slot.start}`
                                const breakSlot = isBreakRange(slot.start, slot.end)

                                if (breakSlot) {
                                  return (
                                    <div
                                      key={key}
                                      data-break-slot="true"
                                      className="pointer-events-none flex min-h-[60px] items-center justify-center rounded-md border border-border/40 bg-muted/40 p-1 text-[11px] font-medium text-muted-foreground"
                                    >
                                      Istirahat
                                    </div>
                                  )
                                }

                                const entrySegment = segmentByStartKey.get(key)
                                const cellOccupant = occupantByCellKey.get(key)

                                if (cellOccupant && !entrySegment) {
                                  const colors = getProdiColor(cellOccupant.sourceEntry.prodi)
                                  return (
                                    <div
                                      key={key}
                                      className={`pointer-events-none min-h-[60px] rounded-md border border-border/30 p-1 ${colors.bg}`}
                                      data-segment-continuation="true"
                                    />
                                  )
                                }

                                const rowSpan = entrySegment
                                  ? calculateRowSpan(entrySegment.startTime, entrySegment.endTime)
                                  : 1

                                return (
                                  <DroppableCell
                                    key={key}
                                    id={key}
                                    className="relative min-h-[60px] rounded-md border border-border/50 p-1"
                                  >
                                    {entrySegment && (
                                      <DraggableCard
                                        id={entrySegment.segmentId}
                                        entry={entrySegment.sourceEntry}
                                        entryIdentity={entrySegment.entryIdentity}
                                        segmentIndex={entrySegment.segmentIndex}
                                        style={{
                                          height: `calc(${rowSpan * 60}px - 4px)`,
                                        }}
                                      >
                                        <ScheduleCard
                                          entry={entrySegment.sourceEntry}
                                          onEdit={handleEdit}
                                          onDelete={handleDelete}
                                          displayMode={entrySegment.isContinuation ? 'continuation' : 'full'}
                                          displayTimeRange={
                                            entrySegment.isContinuation
                                              ? {
                                                  startTime: entrySegment.startTime,
                                                  endTime: entrySegment.endTime,
                                                }
                                              : undefined
                                          }
                                          isDragging={
                                            activeEntry
                                              ? getEntryIdentity(activeEntry) === entrySegment.entryIdentity
                                              : false
                                          }
                                          isFocused={focusedEntryIdentity === entrySegment.entryIdentity}
                                        />
                                      </DraggableCard>
                                    )}
                                  </DroppableCell>
                                )
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* List View (Read-only) */
                    <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                      {DAYS.map((day) => {
                        const dayEntries = entriesByDay[day]
                        if (!dayEntries || dayEntries.length === 0) return null

                        return (
                          <div key={day} className="space-y-2">
                            <h4 className="font-semibold text-sm text-muted-foreground sticky top-0 bg-card py-2 border-b">
                              {fullDayLabels[day]}
                            </h4>
                            <div className="space-y-2">
                              {dayEntries.map((entry) => {
                                const colors = getProdiColor(entry.prodi)
                                return (
                                  <div
                                    key={getEntryIdentity(entry)}
                                    data-list-entry-identity={getEntryIdentity(entry)}
                                    className={`flex items-start gap-3 rounded-lg border p-3 border-l-4 ${colors.bg} ${colors.border} ${
                                      focusedEntryIdentity === getEntryIdentity(entry)
                                        ? 'ring-2 ring-primary/70 animate-pulse'
                                        : ''
                                    }`}
                                  >
                                    <div className="flex flex-col items-center min-w-[70px] text-center">
                                      <span className="text-xs font-medium text-muted-foreground">
                                        {entry.timeSlot.startTime}
                                      </span>
                                      <span className="text-[10px] text-muted-foreground">
                                        {entry.timeSlot.endTime}
                                      </span>
                                      <Badge variant="secondary" className="mt-1 text-[9px]">
                                        {entry.sks} SKS
                                      </Badge>
                                    </div>
                                    
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-start justify-between gap-2">
                                        <div>
                                          <h5 className="font-medium text-sm truncate">{entry.className}</h5>
                                          <p className={`text-xs ${colors.text}`}>{entry.prodi}</p>
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleEdit(entry)}
                                          className="h-7 px-2"
                                        >
                                          Edit
                                        </Button>
                                      </div>
                                      
                                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                          <MapPin className="h-3 w-3" />
                                          {entry.room}
                                        </span>
                                        <span className="flex items-center gap-1">
                                          <Users className="h-3 w-3" />
                                          {entry.participants} mhs
                                        </span>
                                        {entry.needsLab && (
                                          <Badge variant="outline" className="text-[9px]">
                                            Lab
                                          </Badge>
                                        )}
                                      </div>
                                      
                                      {entry.lecturers.length > 0 && (
                                        <p className="mt-1 text-xs text-muted-foreground">
                                          Dosen: {entry.lecturers.join(', ')}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                      
                      {filteredSchedule.length === 0 && (
                        <div className="text-center py-12 text-muted-foreground">
                          <Calendar className="h-12 w-12 mx-auto mb-3 opacity-20" />
                          <p>No schedule entries for {BASIS_LABELS[viewBasis].toLowerCase()} {selectedValue}</p>
                          <p className="text-sm mt-1">Select another {BASIS_LABELS[viewBasis].toLowerCase()} or adjust draft entries</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Legend */}
                  <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
                    <span className="text-xs text-muted-foreground mr-2">Program Studi:</span>
                    {Object.entries({
                      'S1 Informatika': 'bg-violet-500/10 text-violet-400',
                      'S1 Sistem Informasi': 'bg-cyan-500/10 text-cyan-400',
                      'S1 Manajemen': 'bg-blue-500/10 text-blue-400',
                      'S2 Manajemen': 'bg-indigo-500/10 text-indigo-400',
                      'S1 Akuntansi': 'bg-amber-500/10 text-amber-400',
                      'S1 Ekonomi Syariah': 'bg-emerald-500/10 text-emerald-400',
                      'S1 Teknik Kimia': 'bg-orange-500/10 text-orange-400',
                      'S1 Teknik Logistik': 'bg-rose-500/10 text-rose-400',
                      'S1 Manajemen Rekayasa': 'bg-teal-500/10 text-teal-400',
                      'S1 Desain Komunikasi Visual': 'bg-pink-500/10 text-pink-400',
                      'S1 Teknologi Industri Pertanian': 'bg-lime-500/10 text-lime-400',
                    }).map(([prodi, colorClass]) => (
                      <Badge
                        key={prodi}
                        variant="outline"
                        className={`text-[10px] ${colorClass}`}
                      >
                        {prodi}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
              </div>
            </div>
          </main>
      </>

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

              <Button
                onClick={() => { void handleSaveFromQuickActions() }}
                disabled={!canSaveChanges}
                className="gap-2 justify-start sm:justify-center"
              >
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

      <Dialog open={isConstraintDialogOpen} onOpenChange={handleConstraintDialogOpenChange}>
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
            <Button variant="outline" onClick={() => handleConstraintDialogOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Drag overlay */}
      <DragOverlay>
        {activeEntry && (
          <div
            className="w-full opacity-90"
            style={{
              height: `calc(${calculateRowSpan(activeEntry.timeSlot.startTime, activeEntry.timeSlot.endTime) * 60}px - 4px)`,
            }}
          >
            <ScheduleCard
              entry={activeEntry}
              onEdit={() => {}}
              onDelete={() => {}}
              isDragging
            />
          </div>
        )}
      </DragOverlay>

      {/* Edit sheet */}
      <ScheduleEditSheet
        entry={editingEntry}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSave={handleSave}
        availableRooms={rooms}
        scheduleEntries={scheduleState.schedule}
      />
    </DndContext>
  )
}
