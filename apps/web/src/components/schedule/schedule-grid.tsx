'use client'

import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import {
  DndContext,
  DragCancelEvent,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from '@dnd-kit/core'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { ScheduleEditSaveResult } from './schedule-edit.types'
import { SCHEDULE_DENSITY_DIMENSIONS } from './schedule-density'
import { ScheduleCard } from './schedule-card'
import { ScheduleEditSheet } from './schedule-edit-sheet'
import { DroppableCell } from './droppable-cell'
import { DraggableCard } from './draggable-card'
import {
  REPAIR_DRAG_PREFIX,
  ScheduleRepairOverlay,
  ScheduleRepairTray,
} from './schedule-repair-tray'
import {
  buildScheduleGridSegments,
  getEntryIdentityFromDragId,
  isBreakDropTargetTime,
} from './schedule-grid-segments'
import type { ScheduleGridSegment } from './schedule-grid-segments'
export {
  buildScheduleGridSegments,
  isBreakDropTargetTime,
} from './schedule-grid-segments'
import type { ScheduleDensity } from './schedule-density'
import type { ScheduleInteractionMode } from './schedule-interaction'
import type { ScheduleEntry, ScheduleData } from '@/lib/schedule-types'
import { DAYS, TIME_SLOTS } from '@/lib/schedule-types'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'
import {
  getScheduleEntryIdentity,
  hasTimeOverlap,
  toMinutes,
  validateSchedulePlacement,
} from '@/lib/schedule-placement'
import {
  calculateEndTimeWithBreaks,
  isBreakRange,
} from '@/lib/break-times'

interface ScheduleGridProps {
  data: ScheduleData
  onDataChange: (next: ScheduleData) => void
  zoomLevel?: number
  density?: ScheduleDensity
  interactionMode?: ScheduleInteractionMode
  enableMobileDirectEditAssist?: boolean
  highlightedEntryIdentities?: Set<string>
  dimNonHighlighted?: boolean
  focusRequest?: ScheduleGridFocusRequest | null
  onEntrySaveRequest?: (
    currentEntry: ScheduleEntry,
    updatedEntry: ScheduleEntry,
  ) => Promise<ScheduleEditSaveResult> | ScheduleEditSaveResult
  onScheduleChangeRequest?: (
    proposedSchedule: ScheduleData,
    context: ScheduleChangeRequestContext,
  ) => Promise<ScheduleEditSaveResult> | ScheduleEditSaveResult
  repairIssues?: OptimizationPlacementIssue[]
}

export interface ScheduleGridFocusRequest {
  requestId: number
  entryIdentity: string
  day: string
  startTime: string
  room: string
}

export interface ScheduleChangeRequestContext {
  kind: 'move' | 'swap' | 'create'
  activeEntry: ScheduleEntry
  targetEntry?: ScheduleEntry
  targetRoom: string
  targetTime: string
  repairIssueId?: string
}

type ProposedScheduleDropResult =
  | {
      ok: true
      proposedSchedule: ScheduleData
      context: ScheduleChangeRequestContext
    }
  | {
      ok: false
      error: string
    }

function startTimeToSlot(startTime: string): number {
  const slot = TIME_SLOTS.find((it) => it.start === startTime)
  return slot ? TIME_SLOTS.indexOf(slot) + 1 : 1
}

function isTimeWithinEntry(entry: ScheduleEntry, time: string): boolean {
  return time >= entry.timeSlot.startTime && time < entry.timeSlot.endTime
}

function calculateRowSpan(startTime: string, endTime: string): number {
  const startMinutes = toMinutes(startTime)
  const endMinutes = toMinutes(endTime)

  const slotCount = TIME_SLOTS.filter((slot) => {
    if (isBreakRange(slot.start, slot.end)) return false
    const slotStart = toMinutes(slot.start)
    const slotEnd = toMinutes(slot.end)
    return startMinutes < slotEnd && endMinutes > slotStart
  }).length

  return Math.max(1, slotCount)
}

function isPlacementSafe(
  schedule: ScheduleEntry[],
  ignoredIdentities: Set<string>,
  candidate: ScheduleEntry,
): boolean {
  return validateSchedulePlacement({
    schedule,
    candidate,
    ignoredIdentities,
  }).valid
}

function updatePlacement(scheduleEntry: ScheduleEntry, room: string, startTime: string): ScheduleEntry {
  const { endTime } = calculateEndTimeWithBreaks(startTime, scheduleEntry.sks)
  return {
    ...scheduleEntry,
    room,
    timeSlot: {
      ...scheduleEntry.timeSlot,
      period: startTimeToSlot(startTime),
      startTime,
      endTime,
    },
  }
}

function isRepairDragId(id: string) {
  return id.startsWith(REPAIR_DRAG_PREFIX)
}

function getRepairIssueIdFromDragId(id: string) {
  return id.slice(REPAIR_DRAG_PREFIX.length)
}

function buildDraftEntryFromIssue(
  issue: OptimizationPlacementIssue,
  room: string,
  day: string,
  startTime: string,
): ScheduleEntry | null {
  const repair = issue.repair
  if (!repair?.courseId || !repair.lecturerId) return null

  const sks = repair.sks ?? 3
  const { endTime } = calculateEndTimeWithBreaks(startTime, sks)

  return {
    classId: issue.courseCode,
    className: issue.courseName,
    class: issue.className ?? '',
    prodi: issue.prodi ?? '',
    lecturers: issue.lecturerCodes,
    room,
    timeSlot: {
      period: startTimeToSlot(startTime),
      day,
      startTime,
      endTime,
    },
    sks,
    needsLab: repair.needsLab ?? false,
    participants: repair.participants ?? 0,
    classType: repair.classType ?? 'pagi',
    prayerTimeAdded: 0,
    isOverflowToLab: false,
    _meta: {
      courseId: repair.courseId,
      lecturerId: repair.lecturerId,
      roomId: repair.roomId,
      optimizationId: null,
      repairIssueId: issue.id,
    },
  }
}

export function buildProposedScheduleFromDrop(
  data: ScheduleData,
  activeEntryIdentity: string,
  targetRoom: string,
  targetTime: string,
): ProposedScheduleDropResult {
  const entryIndex = data.schedule.findIndex(
    (entry) => getScheduleEntryIdentity(entry) === activeEntryIdentity,
  )
  if (entryIndex === -1) {
    return { ok: false, error: 'Jadwal yang dipindahkan tidak ditemukan.' }
  }

  const entry = data.schedule[entryIndex]
  if (entry.room === targetRoom && entry.timeSlot.startTime === targetTime) {
    return {
      ok: true,
      proposedSchedule: data,
      context: {
        kind: 'move',
        activeEntry: entry,
        targetRoom,
        targetTime,
      },
    }
  }

  const sourceRoom = entry.room
  const sourceStartTime = entry.timeSlot.startTime
  const targetEntryIndex = data.schedule.findIndex((candidate, idx) => {
    if (idx === entryIndex) return false
    if (candidate.timeSlot.day !== entry.timeSlot.day) return false
    if (candidate.room !== targetRoom) return false
    return isTimeWithinEntry(candidate, targetTime)
  })

  const updatedSchedule = [...data.schedule]
  const draggedIdentity = getScheduleEntryIdentity(entry)

  if (targetEntryIndex !== -1) {
    const targetEntry = data.schedule[targetEntryIndex]
    const targetIdentity = getScheduleEntryIdentity(targetEntry)
    const nextDragged = updatePlacement(entry, targetRoom, targetTime)
    const nextTarget = updatePlacement(targetEntry, sourceRoom, sourceStartTime)

    const ignored = new Set<string>([draggedIdentity, targetIdentity])
    const canPlaceDragged = isPlacementSafe(data.schedule, ignored, nextDragged)
    const canPlaceTarget = isPlacementSafe(data.schedule, ignored, nextTarget)
    const hasPairConflict =
      nextDragged.room === nextTarget.room &&
      nextDragged.timeSlot.day === nextTarget.timeSlot.day &&
      hasTimeOverlap(
        nextDragged.timeSlot.startTime,
        nextDragged.timeSlot.endTime,
        nextTarget.timeSlot.startTime,
        nextTarget.timeSlot.endTime,
      )

    if (!canPlaceDragged || !canPlaceTarget || hasPairConflict) {
      return {
        ok: false,
        error: 'Swap is not possible because one class does not fit in the target slot',
      }
    }

    updatedSchedule[entryIndex] = nextDragged
    updatedSchedule[targetEntryIndex] = nextTarget

    return {
      ok: true,
      proposedSchedule: {
        ...data,
        schedule: updatedSchedule,
      },
      context: {
        kind: 'swap',
        activeEntry: entry,
        targetEntry,
        targetRoom,
        targetTime,
      },
    }
  }

  const nextDragged = updatePlacement(entry, targetRoom, targetTime)
  const canPlaceDragged = isPlacementSafe(
    data.schedule,
    new Set<string>([draggedIdentity]),
    nextDragged,
  )

  if (!canPlaceDragged) {
    return {
      ok: false,
      error: 'Move is not possible because the class does not fit in the target slot',
    }
  }

  updatedSchedule[entryIndex] = nextDragged

  return {
    ok: true,
    proposedSchedule: {
      ...data,
      schedule: updatedSchedule,
    },
    context: {
      kind: 'move',
      activeEntry: entry,
      targetRoom,
      targetTime,
    },
  }
}

export function ScheduleGrid({
  data,
  onDataChange,
  zoomLevel = 1,
  density = 'default',
  interactionMode = 'menu',
  enableMobileDirectEditAssist = false,
  highlightedEntryIdentities,
  dimNonHighlighted = false,
  focusRequest,
  onEntrySaveRequest,
  onScheduleChangeRequest,
  repairIssues = [],
}: ScheduleGridProps) {
  const [currentDayIndex, setCurrentDayIndex] = useState(0)
  const [editingEntry, setEditingEntry] = useState<ScheduleEntry | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [activeEntry, setActiveEntry] = useState<ScheduleEntry | null>(null)
  const [activeRepairIssue, setActiveRepairIssue] = useState<OptimizationPlacementIssue | null>(null)
  const [focusedEntryIdentity, setFocusedEntryIdentity] = useState<string | null>(null)
  const [pendingFocusTarget, setPendingFocusTarget] = useState<{
    entryIdentity: string
    day: string
    startTime: string
    room: string
  } | null>(null)
  const lastDragEndedAt = useRef(0)
  const gridRootRef = useRef<HTMLDivElement>(null)
  const clearFocusTimeoutRef = useRef<number | null>(null)
  const lastHandledFocusRequestIdRef = useRef<number | null>(null)

  const currentDay = DAYS[currentDayIndex]
  const isCompact = density === 'compact'
  const isDirectEdit = interactionMode === 'direct-edit'
  const { timeColumnWidth, roomColumnWidth } = SCHEDULE_DENSITY_DIMENSIONS[density]
  const gridRowHeight = 70

  const rooms = Array.from(new Set(data.schedule.map((entry) => entry.room))).sort()
  const highlightedSet = highlightedEntryIdentities ?? null

  const gridTemplateColumns = `${timeColumnWidth}px repeat(${rooms.length}, ${roomColumnWidth}px)`
  const gridWidth = timeColumnWidth + rooms.length * roomColumnWidth

  const dayEntries = useMemo(
    () => data.schedule.filter((entry) => entry.timeSlot.day === currentDay),
    [currentDay, data.schedule],
  )

  const daySegments = useMemo(() => buildScheduleGridSegments(dayEntries), [dayEntries])

  const clearFocusedEntry = useCallback(() => {
    if (clearFocusTimeoutRef.current) {
      window.clearTimeout(clearFocusTimeoutRef.current)
      clearFocusTimeoutRef.current = null
    }
    setFocusedEntryIdentity(null)
  }, [])

  const focusSavedEntry = useCallback(
    (entry: ScheduleEntry) => {
      const entryIdentity = getScheduleEntryIdentity(entry)
      const targetDayIndex = DAYS.findIndex((day) => day === entry.timeSlot.day)

      clearFocusedEntry()
      setPendingFocusTarget({
        entryIdentity,
        day: entry.timeSlot.day,
        startTime: entry.timeSlot.startTime,
        room: entry.room,
      })

      if (targetDayIndex >= 0) {
        setCurrentDayIndex(targetDayIndex)
      }

      toast.success(
        `Saved to ${entry.timeSlot.day}, ${entry.timeSlot.startTime}-${entry.timeSlot.endTime}, room ${entry.room}.`,
      )
    },
    [clearFocusedEntry],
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
    if (!focusRequest || lastHandledFocusRequestIdRef.current === focusRequest.requestId) return

    lastHandledFocusRequestIdRef.current = focusRequest.requestId
    clearFocusedEntry()
    setPendingFocusTarget({
      entryIdentity: focusRequest.entryIdentity,
      day: focusRequest.day,
      startTime: focusRequest.startTime,
      room: focusRequest.room,
    })

    const targetDayIndex = DAYS.findIndex((day) => day === focusRequest.day)
    if (targetDayIndex >= 0) {
      setCurrentDayIndex(targetDayIndex)
    }
  }, [clearFocusedEntry, focusRequest])

  useEffect(() => {
    if (!pendingFocusTarget || currentDay !== pendingFocusTarget.day) return

    const targetEntry = data.schedule.find(
      (entry) => getScheduleEntryIdentity(entry) === pendingFocusTarget.entryIdentity,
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

    const root = gridRootRef.current
    if (!root) return

    const candidates = Array.from(
      root.querySelectorAll<HTMLElement>('[data-entry-identity]'),
    )
    const primaryTarget = candidates.find(
      (element) =>
        element.dataset.entryIdentity === pendingFocusTarget.entryIdentity &&
        element.dataset.entrySegmentIndex === '0',
    )
    const fallbackTarget = candidates.find(
      (element) => element.dataset.entryIdentity === pendingFocusTarget.entryIdentity,
    )
    const targetElement = primaryTarget ?? fallbackTarget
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
  }, [currentDay, data.schedule, pendingFocusTarget])

  const segmentByStartKey = useMemo(() => {
    const map = new Map<string, ScheduleGridSegment>()
    for (const segment of daySegments) {
      map.set(`${segment.room}|${segment.startTime}`, segment)
    }
    return map
  }, [daySegments])

  const occupantByCellKey = useMemo(() => {
    const map = new Map<string, ScheduleGridSegment>()

    for (const segment of daySegments) {
      for (const slot of TIME_SLOTS) {
        if (isBreakRange(slot.start, slot.end)) continue
        if (slot.start <= segment.startTime || slot.start >= segment.endTime) continue
        map.set(`${segment.room}|${slot.start}`, segment)
      }
    }

    return map
  }, [daySegments])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
  )

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const activeId = String(active.id)
    if (isRepairDragId(activeId)) {
      const issueId = getRepairIssueIdFromDragId(activeId)
      setActiveRepairIssue(repairIssues.find((issue) => issue.id === issueId) ?? null)
      setActiveEntry(null)
      return
    }
    const entryIdentity = getEntryIdentityFromDragId(activeId)
    const entry = data.schedule.find((candidate) => getScheduleEntryIdentity(candidate) === entryIdentity)
    setActiveEntry(entry ?? null)
    setActiveRepairIssue(null)
  }

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event
      setActiveEntry(null)
      setActiveRepairIssue(null)
      lastDragEndedAt.current = Date.now()

      if (!over) return

      const activeId = String(active.id)
      const overId = String(over.id)

      const [targetRoom, targetTime] = overId.split('|')
      if (!targetRoom || !targetTime) return

      if (isBreakDropTargetTime(targetTime)) {
        toast.error('Tidak bisa memindahkan jadwal ke slot istirahat')
        return
      }

      if (isRepairDragId(activeId)) {
        const issueId = getRepairIssueIdFromDragId(activeId)
        const issue = repairIssues.find((candidate) => candidate.id === issueId)
        if (!issue?.repair?.draggable) {
          toast.error(issue?.repair?.disabledReason ?? 'Issue ini belum bisa dipindahkan.')
          return
        }

        if (issue.repair.mode === 'move-existing') {
          const scheduleEntryId = issue.repair.scheduleEntryId
          const entry = data.schedule.find((candidate) => candidate._meta?.scheduleId === scheduleEntryId)
          if (!entry) {
            toast.error('Jadwal dari issue ini tidak ditemukan di timetable.')
            return
          }
          const result = buildProposedScheduleFromDrop(
            data,
            getScheduleEntryIdentity(entry),
            targetRoom,
            targetTime,
          )

          if (!result.ok) {
            toast.error(result.error)
            return
          }
          if (result.proposedSchedule === data) return

          const context = {
            ...result.context,
            repairIssueId: issue.id,
          }
          if (onScheduleChangeRequest) {
            const saveResult = await onScheduleChangeRequest(result.proposedSchedule, context)
            if (!saveResult.ok) {
              toast.error(saveResult.error)
              return
            }
            if (saveResult.warning) toast.warning(saveResult.warning)
            return
          }
          onDataChange(result.proposedSchedule)
          return
        }

        if (issue.repair.mode === 'create-draft') {
          const draftEntry = buildDraftEntryFromIssue(issue, targetRoom, currentDay, targetTime)
          if (!draftEntry) {
            toast.error('Data issue belum lengkap untuk dibuat menjadi jadwal.')
            return
          }
          const placement = validateSchedulePlacement({
            schedule: data.schedule,
            candidate: draftEntry,
          })
          if (!placement.valid) {
            toast.error(placement.message ?? 'Slot target tidak valid.')
            return
          }

          const proposedSchedule = {
            ...data,
            schedule: [...data.schedule, draftEntry],
          }
          if (onScheduleChangeRequest) {
            const saveResult = await onScheduleChangeRequest(proposedSchedule, {
              kind: 'create',
              activeEntry: draftEntry,
              targetRoom,
              targetTime,
              repairIssueId: issue.id,
            })
            if (!saveResult.ok) {
              toast.error(saveResult.error)
              return
            }
            if (saveResult.warning) toast.warning(saveResult.warning)
            return
          }
          onDataChange(proposedSchedule)
          return
        }
      }

      const activeEntryIdentity = getEntryIdentityFromDragId(activeId)

      const result = buildProposedScheduleFromDrop(
        data,
        activeEntryIdentity,
        targetRoom,
        targetTime,
      )

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      if (result.proposedSchedule === data) {
        return
      }

      if (onScheduleChangeRequest) {
        const saveResult = await onScheduleChangeRequest(
          result.proposedSchedule,
          result.context,
        )

        if (!saveResult.ok) {
          toast.error(saveResult.error)
          return
        }

        if (saveResult.warning) {
          toast.warning(saveResult.warning)
        }
        return
      }

      onDataChange(result.proposedSchedule)
    },
    [currentDay, data, onDataChange, onScheduleChangeRequest, repairIssues],
  )

  const handleDragCancel = useCallback((_event: DragCancelEvent) => {
    setActiveEntry(null)
    setActiveRepairIssue(null)
    lastDragEndedAt.current = Date.now()
  }, [])

  const getDropPreviewState = useCallback(
    (targetRoom: string, targetTime: string): 'valid' | 'invalid' => {
      if (!activeEntry) return 'invalid'
      if (isBreakDropTargetTime(targetTime)) return 'invalid'

      if (activeEntry.room === targetRoom && activeEntry.timeSlot.startTime === targetTime) {
        return 'valid'
      }

      const draggedIdentity = getScheduleEntryIdentity(activeEntry)
      const sourceRoom = activeEntry.room
      const sourceStartTime = activeEntry.timeSlot.startTime

      const targetEntry = data.schedule.find((candidate) => {
        const candidateIdentity = getScheduleEntryIdentity(candidate)
        if (candidateIdentity === draggedIdentity) return false
        if (candidate.timeSlot.day !== activeEntry.timeSlot.day) return false
        if (candidate.room !== targetRoom) return false
        return isTimeWithinEntry(candidate, targetTime)
      })

      if (targetEntry) {
        const targetIdentity = getScheduleEntryIdentity(targetEntry)
        const nextDragged = updatePlacement(activeEntry, targetRoom, targetTime)
        const nextTarget = updatePlacement(targetEntry, sourceRoom, sourceStartTime)

        const ignored = new Set<string>([draggedIdentity, targetIdentity])
        const canPlaceDragged = isPlacementSafe(data.schedule, ignored, nextDragged)

        const canPlaceTarget = isPlacementSafe(data.schedule, ignored, nextTarget)

        const hasPairConflict =
          nextDragged.room === nextTarget.room &&
          nextDragged.timeSlot.day === nextTarget.timeSlot.day &&
          hasTimeOverlap(
            nextDragged.timeSlot.startTime,
            nextDragged.timeSlot.endTime,
            nextTarget.timeSlot.startTime,
            nextTarget.timeSlot.endTime,
          )

        return canPlaceDragged && canPlaceTarget && !hasPairConflict ? 'valid' : 'invalid'
      }

      const nextDragged = updatePlacement(activeEntry, targetRoom, targetTime)
      const canPlaceDragged = isPlacementSafe(data.schedule, new Set<string>([draggedIdentity]), nextDragged)

      return canPlaceDragged ? 'valid' : 'invalid'
    },
    [activeEntry, data.schedule],
  )

  const handleEdit = (entry: ScheduleEntry) => {
    setEditingEntry(entry)
    setIsEditOpen(true)
  }

  const handleCardEditRequest = useCallback(
    (entry: ScheduleEntry) => {
      if (isDirectEdit && Date.now() - lastDragEndedAt.current < 250) {
        return
      }

      handleEdit(entry)
    },
    [isDirectEdit],
  )

  const handleDelete = (entry: ScheduleEntry) => {
    const identity = getScheduleEntryIdentity(entry)
    setEditingEntry((current) =>
      current && getScheduleEntryIdentity(current) === identity ? null : current,
    )
    setIsEditOpen(false)

    onDataChange({
      ...data,
      schedule: data.schedule.filter((e) => getScheduleEntryIdentity(e) !== identity),
    })
  }

  const editSheetDeleteHandler = interactionMode === 'direct-edit' ? undefined : handleDelete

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

    if (onEntrySaveRequest) {
      const result = await onEntrySaveRequest(editingEntry, updatedEntry)
      if (result.ok) {
        if (result.warning) {
          toast.warning(result.warning)
        }
        setEditingEntry(null)
        focusSavedEntry(updatedEntry)
      }
      return result
    }

    const editingIdentity = getScheduleEntryIdentity(editingEntry)

    const updatedSchedule = data.schedule.map((entry) =>
      getScheduleEntryIdentity(entry) === editingIdentity ? updatedEntry : entry,
    )

    onDataChange({
      ...data,
      schedule: updatedSchedule,
    })
    setEditingEntry(null)
    focusSavedEntry(updatedEntry)
    return { ok: true }
  }

  const navigateDay = (direction: 'prev' | 'next') => {
    if (direction === 'prev') {
      setCurrentDayIndex((prev) => (prev > 0 ? prev - 1 : DAYS.length - 1))
    } else {
      setCurrentDayIndex((prev) => (prev < DAYS.length - 1 ? prev + 1 : 0))
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className="flex w-full max-w-full flex-col gap-4 lg:flex-row lg:items-start">
        {repairIssues.length > 0 ? <ScheduleRepairTray issues={repairIssues} /> : null}
        <div ref={gridRootRef} className="min-w-0 flex-1 overflow-hidden rounded-lg">
          <Card className="w-full bg-card" style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top left' }}>
          <CardHeader className="flex flex-row items-center justify-between ">
            <CardTitle className={isCompact ? 'text-lg' : 'text-xl'}>{currentDay}</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => navigateDay('prev')}>
                <ChevronLeft className="h-5 w-5" />
                <span className="sr-only">Previous day</span>
              </Button>
              <Button variant="ghost" size="icon" onClick={() => navigateDay('next')}>
                <ChevronRight className="h-5 w-5" />
                <span className="sr-only">Next day</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="relative overflow-x-auto overflow-y-hidden p-0">
            <div className="min-w-max" style={{ width: gridWidth }}>
              <div className="sticky top-0 z-30 grid border-y border-r bg-card" style={{ gridTemplateColumns }}>
                <div
                  className={`sticky left-0 z-40 flex items-center bg-card font-medium text-muted-foreground ${
                    isCompact ? 'px-1.5 py-2 text-[11px]' : 'p-3 text-sm'
                  }`}
                >
                  Time
                </div>
                {rooms.map((room) => (
                  <div
                    key={room}
                    className={`border-l flex items-center justify-center text-center font-medium ${isCompact ? 'px-1.5 py-2 text-[11px]' : 'p-3 text-sm'}`}
                  >
                    {room}
                  </div>
                ))}
              </div>

              {TIME_SLOTS.map((timeSlot, timeIndex) => {
                const breakSlot = isBreakRange(timeSlot.start, timeSlot.end)

                return (
                  <div
                    key={timeSlot.label}
                    className={`grid border-b border-r ${timeIndex === 0 ? 'border-t' : ''}`}
                    style={{ gridTemplateColumns }}
                  >
                    <div
                      className={`sticky left-0 z-20 bg-card text-muted-foreground ${
                        isCompact ? 'px-1.5 py-1.5 text-[10px]' : 'p-2 text-xs'
                      }`}
                    >
                      {timeSlot.label}
                    </div>

                    {rooms.map((room) => {
                      const key = `${room}|${timeSlot.start}`

                      if (breakSlot) {
                        return (
                          <div
                            key={key}
                            data-break-slot="true"
                            className="pointer-events-none relative flex items-center justify-center border-l bg-muted/40 p-1 text-[11px] font-medium text-muted-foreground"
                            style={{ height: gridRowHeight }}
                          >
                            Istirahat
                          </div>
                        )
                      }

                      const entrySegment = segmentByStartKey.get(key)
                      const cellOccupant = occupantByCellKey.get(key)
                      const dropPreview = activeEntry ? getDropPreviewState(room, timeSlot.start) : undefined

                      if (cellOccupant && !entrySegment) {
                        return (
                          <DroppableCell
                            key={key}
                            id={key}
                            className="relative border-l p-1"
                            dropPreview={dropPreview}
                            style={{ height: gridRowHeight }}
                          >
                            <div className="pointer-events-none h-full w-full" data-segment-continuation="true" />
                          </DroppableCell>
                        )
                      }

                      const rowSpan = entrySegment ? calculateRowSpan(entrySegment.startTime, entrySegment.endTime) : 1

                      return (
                        <DroppableCell
                          key={key}
                          id={key}
                          className="relative border-l p-1"
                          dropPreview={dropPreview}
                          style={{ height: gridRowHeight }}
                        >
                          {entrySegment && (
                            <DraggableCard
                              id={entrySegment.segmentId}
                              entry={entrySegment.sourceEntry}
                              entryIdentity={entrySegment.entryIdentity}
                              segmentIndex={entrySegment.segmentIndex}
                              style={{
                                height: `calc(${rowSpan * gridRowHeight}px + ${Math.max(0, rowSpan)}px - 8px)`,
                              }}
                            >
                              <ScheduleCard
                                entry={entrySegment.sourceEntry}
                                onEdit={handleCardEditRequest}
                                onDelete={handleDelete}
                                density={density}
                                interactionMode={interactionMode}
                                enableMobileDirectEditAssist={enableMobileDirectEditAssist}
                                isDimmed={
                                  !!(dimNonHighlighted && highlightedSet && !highlightedSet.has(entrySegment.entryIdentity))
                                }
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
                                    ? getScheduleEntryIdentity(activeEntry) === entrySegment.entryIdentity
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
                )
              })}
            </div>
          </CardContent>
          </Card>
        </div>
      </div>

      <DragOverlay>
        {activeRepairIssue ? (
          <ScheduleRepairOverlay issue={activeRepairIssue} />
        ) : activeEntry ? (
          <div
            className="opacity-80"
            style={{
              width: roomColumnWidth,
              height: `calc(${calculateRowSpan(activeEntry.timeSlot.startTime, activeEntry.timeSlot.endTime) * gridRowHeight}px + ${Math.max(0, calculateRowSpan(activeEntry.timeSlot.startTime, activeEntry.timeSlot.endTime))}px - 8px)`,
            }}
          >
            <ScheduleCard
              entry={activeEntry}
              onEdit={() => {}}
              onDelete={() => {}}
              isDragging
              density={density}
              interactionMode={interactionMode}
              enableMobileDirectEditAssist={enableMobileDirectEditAssist}
              isDimmed={
                !!(
                  dimNonHighlighted &&
                  highlightedSet &&
                  !highlightedSet.has(getScheduleEntryIdentity(activeEntry))
                )
              }
            />
          </div>
        ) : null}
      </DragOverlay>

      <ScheduleEditSheet
        entry={editingEntry}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSave={handleSave}
        availableRooms={rooms}
        scheduleEntries={data.schedule}
        interactionMode={interactionMode}
        onDelete={editSheetDeleteHandler}
      />
    </DndContext>
  )
}
