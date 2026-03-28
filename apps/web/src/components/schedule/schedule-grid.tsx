'use client'

import { useState, useCallback } from 'react'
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
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScheduleCard } from './schedule-card'
import { ScheduleEditSheet } from './schedule-edit-sheet'
import { DroppableCell } from './droppable-cell'
import { DraggableCard } from './draggable-card'
import type { ScheduleEntry, ScheduleData } from '@/lib/schedule-types'
import { DAYS, TIME_SLOTS } from '@/lib/schedule-types'

interface ScheduleGridProps {
  data: ScheduleData
  onDataChange: (next: ScheduleData) => void
  zoomLevel?: number
}

function getEntryIdentity(entry: ScheduleEntry): string {
  return (
    entry._meta?.scheduleId ??
    `${entry.classId}-${entry.class}-${entry.timeSlot.day}-${entry.timeSlot.startTime}-${entry.room}`
  )
}

function startTimeToSlot(startTime: string): number {
  const slot = TIME_SLOTS.find((it) => it.start === startTime)
  return slot ? TIME_SLOTS.indexOf(slot) + 1 : 1
}

export function ScheduleGrid({ data, onDataChange, zoomLevel = 1 }: ScheduleGridProps) {
  const [currentDayIndex, setCurrentDayIndex] = useState(0)
  const [editingEntry, setEditingEntry] = useState<ScheduleEntry | null>(null)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [activeEntry, setActiveEntry] = useState<ScheduleEntry | null>(null)

  const currentDay = DAYS[currentDayIndex]
  const timeColumnWidth = 100
  const roomColumnWidth = 140

  // Get unique rooms from schedule
  const rooms = Array.from(
    new Set(data.schedule.map((entry) => entry.room))
  ).sort()

  const gridTemplateColumns = `${timeColumnWidth}px repeat(${rooms.length}, ${roomColumnWidth}px)`
  const gridWidth = Math.max(1200, timeColumnWidth + rooms.length * roomColumnWidth)

  // Filter entries for current day
  const dayEntries = data.schedule.filter(
    (entry) => entry.timeSlot.day === currentDay
  )

  // Helper to convert time string to minutes
  const timeToMinutes = (time: string): number => {
    const [hours, minutes] = time.split(':').map(Number)
    return hours * 60 + minutes
  }

  // Get entry at specific position
  const getEntryAtPosition = (room: string, timeSlotStart: string) => {
    return dayEntries.find(
      (entry) =>
        entry.room === room && entry.timeSlot.startTime === timeSlotStart
    )
  }

  // Check if a cell is occupied by an entry that spans multiple rows
  const getCellOccupant = (room: string, timeSlotStart: string): ScheduleEntry | null => {
    return dayEntries.find((entry) => {
      if (entry.room !== room) return false
      const entryStart = entry.timeSlot.startTime
      const entryEnd = entry.timeSlot.endTime
      return timeSlotStart > entryStart && timeSlotStart < entryEnd
    }) || null
  }

  // Calculate row span based on start and end time using minutes
  const calculateRowSpan = (startTime: string, endTime: string) => {
    const startMinutes = timeToMinutes(startTime)
    const endMinutes = timeToMinutes(endTime)
    const durationMinutes = endMinutes - startMinutes
    // Each slot is 50 minutes
    return Math.max(1, Math.ceil(durationMinutes / 50))
  }

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event
    const entry = data.schedule.find(
      (e) => getEntryIdentity(e) === active.id
    )
    setActiveEntry(entry || null)
  }

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      setActiveEntry(null)

      if (!over) return

      const activeId = active.id as string
      const overId = over.id as string

      // Parse the over ID to get room and time slot
      const [targetRoom, targetTime] = overId.split('|')
      if (!targetRoom || !targetTime) return

      // Find the dragged entry
      const entryIndex = data.schedule.findIndex(
        (e) => getEntryIdentity(e) === activeId
      )
      if (entryIndex === -1) return

      const entry = data.schedule[entryIndex]

      if (entry.room === targetRoom && entry.timeSlot.startTime === targetTime) {
        return
      }

      // Calculate duration of the original entry in minutes
      const originalStartMinutes = timeToMinutes(entry.timeSlot.startTime)
      const originalEndMinutes = timeToMinutes(entry.timeSlot.endTime)
      const durationMinutes = originalEndMinutes - originalStartMinutes

      // Calculate new end time based on original duration
      const newStartMinutes = timeToMinutes(targetTime)
      const newEndMinutes = newStartMinutes + durationMinutes

      // Convert back to time string
      const endHours = Math.floor(newEndMinutes / 60)
      const endMins = newEndMinutes % 60
      const newEndTime = `${String(endHours).padStart(2, '0')}:${String(endMins).padStart(2, '0')}`

      // Update the schedule
      const updatedSchedule = [...data.schedule]
      updatedSchedule[entryIndex] = {
        ...entry,
        room: targetRoom,
        timeSlot: {
          ...entry.timeSlot,
          period: startTimeToSlot(targetTime),
          startTime: targetTime,
          endTime: newEndTime,
        },
      }

      onDataChange({
        ...data,
        schedule: updatedSchedule,
      })
    },
    [data, onDataChange]
  )

  const handleEdit = (entry: ScheduleEntry) => {
    setEditingEntry(entry)
    setIsEditOpen(true)
  }

  const handleDelete = (entry: ScheduleEntry) => {
    const identity = getEntryIdentity(entry)

    onDataChange({
      ...data,
      schedule: data.schedule.filter((e) => getEntryIdentity(e) !== identity),
    })
  }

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

    const updatedSchedule = data.schedule.map((e) =>
      getEntryIdentity(e) === editingIdentity
        ? updatedEntry
        : e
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
    >
      <div className="w-full max-w-full overflow-hidden rounded-lg">
        <Card className="w-full bg-card" style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top left' }}>
          <CardHeader className="flex flex-row items-center justify-between ">
            <CardTitle className="text-xl">{currentDay}</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigateDay('prev')}
              >
                <ChevronLeft className="h-5 w-5" />
                <span className="sr-only">Previous day</span>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigateDay('next')}
              >
                <ChevronRight className="h-5 w-5" />
                <span className="sr-only">Next day</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="relative max-h-[calc(100vh-140px)] overflow-auto p-0 overscroll-contain">
                <div className="min-w-max" style={{ width: gridWidth }}>
                {/* Header row with rooms */}
                <div className="sticky top-0 z-30 grid border-y border-r bg-card" style={{ gridTemplateColumns }}>
                  <div className="sticky left-0 z-40 bg-card p-3 text-sm font-medium text-muted-foreground">
                    Time
                  </div>
                  {rooms.map((room) => (
                  <div
                    key={room}
                    className="border-l p-3 text-center text-sm font-medium"
                    >
                      {room}
                    </div>
                  ))}
                </div>

                {/* Time slots */}
                { /* @ts-ignore */}
                {TIME_SLOTS.map((timeSlot, timeIndex) => (
                  <div
                    key={timeSlot.label}
                    className={`grid border-b border-r ${timeIndex === 0 ? 'border-t' : ''}`}
                    style={{ gridTemplateColumns }}
                  >
                    {/* Time label */}
                    <div className="sticky left-0 z-20 bg-card p-2 text-xs text-muted-foreground">
                      {timeSlot.label}
                    </div>

                    {/* Room cells */}
                    {rooms.map((room) => {
                      const entry = getEntryAtPosition(room, timeSlot.start)
                      const cellOccupant = getCellOccupant(room, timeSlot.start)

                      // Skip cells that are part of a multi-row entry
                      if (cellOccupant && !entry) {
                        return (
                          <div
                            key={`${room}-${timeSlot.start}`}
                            className="pointer-events-none relative h-[70px] border-l p-1"
                          />
                        )
                      }

                      const rowSpan = entry
                        ? calculateRowSpan(
                            entry.timeSlot.startTime,
                            entry.timeSlot.endTime
                          )
                        : 1

                      return (
                        <DroppableCell
                          key={`${room}-${timeSlot.start}`}
                          id={`${room}|${timeSlot.start}`}
                          className="relative h-[70px] border-l p-1"
                        >
                          {entry && (
                            <DraggableCard
                              id={getEntryIdentity(entry)}
                              entry={entry}
                              style={{
                                height: `calc(${rowSpan * 70}px + ${Math.max(0, rowSpan)}px - 8px)`,
                              }}
                            >
                                <ScheduleCard
                                  entry={entry}
                                  onEdit={handleEdit}
                                  onDelete={handleDelete}
                                  isDragging={
                                    activeEntry ? getEntryIdentity(activeEntry) === getEntryIdentity(entry) : false
                                  }
                                />
                              </DraggableCard>
                          )}
                        </DroppableCell>
                      )
                    })}
                  </div>
                ))}
                </div>
          </CardContent>
        </Card>
      </div>

      {/* Drag overlay */}
      <DragOverlay>
        {activeEntry && (
          <div
            className="w-[140px] opacity-80"
            style={{
              height: `calc(${calculateRowSpan(activeEntry.timeSlot.startTime, activeEntry.timeSlot.endTime) * 70}px + ${Math.max(0, calculateRowSpan(activeEntry.timeSlot.startTime, activeEntry.timeSlot.endTime))}px - 8px)`,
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
      />
    </DndContext>
  )
}
