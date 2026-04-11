'use client'

import { useState, useCallback, useMemo, useRef } from 'react'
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
import { SCHEDULE_DENSITY_DIMENSIONS } from './schedule-density'
import { ScheduleCard } from './schedule-card'
import { ScheduleEditSheet } from './schedule-edit-sheet'
import { DroppableCell } from './droppable-cell'
import { DraggableCard } from './draggable-card'
import type { ScheduleDensity } from './schedule-density'
import type { ScheduleInteractionMode } from './schedule-interaction'
import type { ScheduleEntry, ScheduleData } from '@/lib/schedule-types'
import { DAYS, TIME_SLOTS } from '@/lib/schedule-types'
import {
  calculateEndTimeWithBreaks,
  isBreakRange,
  isBreakStartTime,
  isTimeInsideBreak,
  splitEntryIntoNonBreakSegments,
} from '@/lib/break-times'

interface ScheduleGridProps {
  data: ScheduleData
  onDataChange: (next: ScheduleData) => void
  zoomLevel?: number
  density?: ScheduleDensity
  interactionMode?: ScheduleInteractionMode
}

export interface ScheduleGridSegment {
  segmentId: string
  entryIdentity: string
  sourceEntry: ScheduleEntry
  room: string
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

function startTimeToSlot(startTime: string): number {
  const slot = TIME_SLOTS.find((it) => it.start === startTime)
  return slot ? TIME_SLOTS.indexOf(slot) + 1 : 1
}

function isTimeWithinEntry(entry: ScheduleEntry, time: string): boolean {
  return time >= entry.timeSlot.startTime && time < entry.timeSlot.endTime
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function hasOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(endA) > toMinutes(startB)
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

export function buildScheduleGridSegments(dayEntries: ScheduleEntry[]): ScheduleGridSegment[] {
  return dayEntries.flatMap((entry) => {
    const entryIdentity = getEntryIdentity(entry)
    const segments = splitEntryIntoNonBreakSegments(entry, TIME_SLOTS)
    return segments.map((segment, index) => ({
      segmentId: `${entryIdentity}${SEGMENT_ID_SEPARATOR}${segment.startTime}-${segment.endTime}`,
      entryIdentity,
      sourceEntry: entry,
      room: entry.room,
      day: entry.timeSlot.day,
      startTime: segment.startTime,
      endTime: segment.endTime,
      segmentIndex: index,
      segmentCount: segments.length,
      isContinuation: index > 0,
    }))
  })
}

function isPlacementSafe(
  schedule: ScheduleEntry[],
  movingIdentity: string,
  room: string,
  day: string,
  startTime: string,
  endTime: string,
  ignoredIdentities: Set<string>,
): boolean {
  const dayStart = TIME_SLOTS[0]?.start ?? '07:30'
  const dayEnd = TIME_SLOTS[TIME_SLOTS.length - 1]?.end ?? '21:00'

  if (isBreakDropTargetTime(startTime)) {
    return false
  }

  if (
    toMinutes(startTime) < toMinutes(dayStart) ||
    toMinutes(endTime) > toMinutes(dayEnd) ||
    toMinutes(endTime) <= toMinutes(startTime)
  ) {
    return false
  }

  for (const entry of schedule) {
    const identity = getEntryIdentity(entry)
    if (identity === movingIdentity || ignoredIdentities.has(identity)) continue
    if (entry.timeSlot.day !== day || entry.room !== room) continue

    if (hasOverlap(startTime, endTime, entry.timeSlot.startTime, entry.timeSlot.endTime)) {
      return false
    }
  }

  return true
}

export function ScheduleGrid({
  data,
  onDataChange,
  zoomLevel = 1,
  density = 'default',
  interactionMode = 'menu',
}: ScheduleGridProps) {
  const [currentDayIndex, setCurrentDayIndex] = useState(0)
  const [editingEntry, setEditingEntry] = useState<ScheduleEntry | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [activeEntry, setActiveEntry] = useState<ScheduleEntry | null>(null)
  const lastDragEndedAt = useRef(0)

  const currentDay = DAYS[currentDayIndex]
  const isCompact = density === 'compact'
  const isDirectEdit = interactionMode === 'direct-edit'
  const { timeColumnWidth, roomColumnWidth } = SCHEDULE_DENSITY_DIMENSIONS[density]
  const gridRowHeight = 70

  const rooms = Array.from(new Set(data.schedule.map((entry) => entry.room))).sort()

  const gridTemplateColumns = `${timeColumnWidth}px repeat(${rooms.length}, ${roomColumnWidth}px)`
  const gridWidth = timeColumnWidth + rooms.length * roomColumnWidth

  const dayEntries = useMemo(
    () => data.schedule.filter((entry) => entry.timeSlot.day === currentDay),
    [currentDay, data.schedule],
  )

  const daySegments = useMemo(() => buildScheduleGridSegments(dayEntries), [dayEntries])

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
    const entryIdentity = getEntryIdentityFromDragId(activeId)
    const entry = data.schedule.find((candidate) => getEntryIdentity(candidate) === entryIdentity)
    setActiveEntry(entry ?? null)
  }

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveEntry(null)
      lastDragEndedAt.current = Date.now()

      if (!over) return

      const activeId = String(active.id)
      const activeEntryIdentity = getEntryIdentityFromDragId(activeId)
      const overId = String(over.id)

      const [targetRoom, targetTime] = overId.split('|')
      if (!targetRoom || !targetTime) return

      if (isBreakDropTargetTime(targetTime)) {
        toast.error('Tidak bisa memindahkan jadwal ke slot istirahat')
        return
      }

      const entryIndex = data.schedule.findIndex((entry) => getEntryIdentity(entry) === activeEntryIdentity)
      if (entryIndex === -1) return

      const entry = data.schedule[entryIndex]

      if (entry.room === targetRoom && entry.timeSlot.startTime === targetTime) {
        return
      }

      const sourceRoom = entry.room
      const sourceStartTime = entry.timeSlot.startTime

      const targetEntryIndex = data.schedule.findIndex((candidate, idx) => {
        if (idx === entryIndex) return false
        if (candidate.timeSlot.day !== entry.timeSlot.day) return false
        if (candidate.room !== targetRoom) return false
        return isTimeWithinEntry(candidate, targetTime)
      })

      const updatePlacement = (scheduleEntry: ScheduleEntry, room: string, startTime: string): ScheduleEntry => {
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

      const updatedSchedule = [...data.schedule]
      const draggedIdentity = getEntryIdentity(entry)

      if (targetEntryIndex !== -1) {
        const targetEntry = data.schedule[targetEntryIndex]
        const targetIdentity = getEntryIdentity(targetEntry)

        const nextDragged = updatePlacement(entry, targetRoom, targetTime)
        const nextTarget = updatePlacement(targetEntry, sourceRoom, sourceStartTime)

        const ignored = new Set<string>([draggedIdentity, targetIdentity])
        const canPlaceDragged = isPlacementSafe(
          data.schedule,
          draggedIdentity,
          nextDragged.room,
          nextDragged.timeSlot.day,
          nextDragged.timeSlot.startTime,
          nextDragged.timeSlot.endTime,
          ignored,
        )

        const canPlaceTarget = isPlacementSafe(
          data.schedule,
          targetIdentity,
          nextTarget.room,
          nextTarget.timeSlot.day,
          nextTarget.timeSlot.startTime,
          nextTarget.timeSlot.endTime,
          ignored,
        )

        const hasPairConflict =
          nextDragged.room === nextTarget.room &&
          nextDragged.timeSlot.day === nextTarget.timeSlot.day &&
          hasOverlap(
            nextDragged.timeSlot.startTime,
            nextDragged.timeSlot.endTime,
            nextTarget.timeSlot.startTime,
            nextTarget.timeSlot.endTime,
          )

        if (!canPlaceDragged || !canPlaceTarget || hasPairConflict) {
          toast.error('Swap is not possible because one class does not fit in the target slot')
          return
        }

        updatedSchedule[entryIndex] = nextDragged
        updatedSchedule[targetEntryIndex] = nextTarget
      } else {
        const nextDragged = updatePlacement(entry, targetRoom, targetTime)
        const canPlaceDragged = isPlacementSafe(
          data.schedule,
          draggedIdentity,
          nextDragged.room,
          nextDragged.timeSlot.day,
          nextDragged.timeSlot.startTime,
          nextDragged.timeSlot.endTime,
          new Set<string>([draggedIdentity]),
        )

        if (!canPlaceDragged) {
          toast.error('Move is not possible because the class does not fit in the target slot')
          return
        }

        updatedSchedule[entryIndex] = nextDragged
      }

      onDataChange({
        ...data,
        schedule: updatedSchedule,
      })
    },
    [data, onDataChange],
  )

  const handleDragCancel = useCallback((_event: DragCancelEvent) => {
    setActiveEntry(null)
    lastDragEndedAt.current = Date.now()
  }, [])

  const getDropPreviewState = useCallback(
    (targetRoom: string, targetTime: string): 'valid' | 'invalid' => {
      if (!activeEntry) return 'invalid'
      if (isBreakDropTargetTime(targetTime)) return 'invalid'

      if (activeEntry.room === targetRoom && activeEntry.timeSlot.startTime === targetTime) {
        return 'valid'
      }

      const draggedIdentity = getEntryIdentity(activeEntry)
      const sourceRoom = activeEntry.room
      const sourceStartTime = activeEntry.timeSlot.startTime

      const targetEntry = data.schedule.find((candidate) => {
        const candidateIdentity = getEntryIdentity(candidate)
        if (candidateIdentity === draggedIdentity) return false
        if (candidate.timeSlot.day !== activeEntry.timeSlot.day) return false
        if (candidate.room !== targetRoom) return false
        return isTimeWithinEntry(candidate, targetTime)
      })

      const updatePlacement = (scheduleEntry: ScheduleEntry, room: string, startTime: string): ScheduleEntry => {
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

      if (targetEntry) {
        const targetIdentity = getEntryIdentity(targetEntry)
        const nextDragged = updatePlacement(activeEntry, targetRoom, targetTime)
        const nextTarget = updatePlacement(targetEntry, sourceRoom, sourceStartTime)

        const ignored = new Set<string>([draggedIdentity, targetIdentity])
        const canPlaceDragged = isPlacementSafe(
          data.schedule,
          draggedIdentity,
          nextDragged.room,
          nextDragged.timeSlot.day,
          nextDragged.timeSlot.startTime,
          nextDragged.timeSlot.endTime,
          ignored,
        )

        const canPlaceTarget = isPlacementSafe(
          data.schedule,
          targetIdentity,
          nextTarget.room,
          nextTarget.timeSlot.day,
          nextTarget.timeSlot.startTime,
          nextTarget.timeSlot.endTime,
          ignored,
        )

        const hasPairConflict =
          nextDragged.room === nextTarget.room &&
          nextDragged.timeSlot.day === nextTarget.timeSlot.day &&
          hasOverlap(
            nextDragged.timeSlot.startTime,
            nextDragged.timeSlot.endTime,
            nextTarget.timeSlot.startTime,
            nextTarget.timeSlot.endTime,
          )

        return canPlaceDragged && canPlaceTarget && !hasPairConflict ? 'valid' : 'invalid'
      }

      const nextDragged = updatePlacement(activeEntry, targetRoom, targetTime)
      const canPlaceDragged = isPlacementSafe(
        data.schedule,
        draggedIdentity,
        nextDragged.room,
        nextDragged.timeSlot.day,
        nextDragged.timeSlot.startTime,
        nextDragged.timeSlot.endTime,
        new Set<string>([draggedIdentity]),
      )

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
    const identity = getEntryIdentity(entry)
    setEditingEntry((current) => (current && getEntryIdentity(current) === identity ? null : current))
    setIsEditOpen(false)

    onDataChange({
      ...data,
      schedule: data.schedule.filter((e) => getEntryIdentity(e) !== identity),
    })
  }

  const editSheetDeleteHandler = interactionMode === 'direct-edit' ? undefined : handleDelete

  const handleSave = (updatedEntry: ScheduleEntry) => {
    if (!editingEntry) return

    const isNoopUpdate =
      editingEntry.timeSlot.day === updatedEntry.timeSlot.day &&
      editingEntry.timeSlot.startTime === updatedEntry.timeSlot.startTime &&
      editingEntry.timeSlot.endTime === updatedEntry.timeSlot.endTime &&
      editingEntry.room === updatedEntry.room

    if (isNoopUpdate) {
      setEditingEntry(null)
      return
    }

    const editingIdentity = getEntryIdentity(editingEntry)

    const updatedSchedule = data.schedule.map((entry) =>
      getEntryIdentity(entry) === editingIdentity ? updatedEntry : entry,
    )

    onDataChange({
      ...data,
      schedule: updatedSchedule,
    })
    setEditingEntry(null)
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
      <div className="w-full max-w-full overflow-hidden rounded-lg">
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
          <CardContent className="relative max-h-[calc(100vh-140px)] overflow-auto p-0 overscroll-contain">
            <div className="min-w-max" style={{ width: gridWidth }}>
              <div className="sticky top-0 z-30 grid border-y border-r bg-card" style={{ gridTemplateColumns }}>
                <div
                  className={`sticky left-0 z-40 bg-card font-medium text-muted-foreground ${
                    isCompact ? 'px-1.5 py-2 text-[11px]' : 'p-3 text-sm'
                  }`}
                >
                  Time
                </div>
                {rooms.map((room) => (
                  <div
                    key={room}
                    className={`border-l text-center font-medium ${isCompact ? 'px-1.5 py-2 text-[11px]' : 'p-3 text-sm'}`}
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
                          <div
                            key={key}
                            className="pointer-events-none relative border-l p-1"
                            style={{ height: gridRowHeight }}
                            data-segment-continuation="true"
                          />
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

      <DragOverlay>
        {activeEntry && (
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
            />
          </div>
        )}
      </DragOverlay>

      <ScheduleEditSheet
        entry={editingEntry}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSave={handleSave}
        availableRooms={rooms}
        interactionMode={interactionMode}
        onDelete={editSheetDeleteHandler}
      />
    </DndContext>
  )
}
