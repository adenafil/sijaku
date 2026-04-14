'use client'

import type { TouchEvent } from 'react'
import { MoreVertical, Clock, Users, AlertTriangle, DoorOpen } from 'lucide-react'
import type { ScheduleDensity } from './schedule-density'
import type { ScheduleInteractionMode } from './schedule-interaction'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import type { ScheduleEntry } from '@/lib/schedule-types'
import { getProdiColor, hasOverlapWithPrayerTime } from '@/lib/schedule-types'
import { cn } from '@/lib/utils'

type ScheduleCardDisplayMode = 'full' | 'continuation'

interface ScheduleCardTimeRange {
  startTime: string
  endTime: string
}

interface ScheduleCardProps {
  entry: ScheduleEntry
  onEdit: (entry: ScheduleEntry) => void
  onDelete: (entry: ScheduleEntry) => void
  isDragging?: boolean
  isFocused?: boolean
  isDimmed?: boolean
  displayMode?: ScheduleCardDisplayMode
  displayTimeRange?: ScheduleCardTimeRange
  density?: ScheduleDensity
  interactionMode?: ScheduleInteractionMode
  enableMobileDirectEditAssist?: boolean
}

const TOUCH_DOUBLE_TAP_THRESHOLD_MS = 320

export function ScheduleCard({
  entry,
  onEdit,
  onDelete,
  isDragging,
  isFocused = false,
  isDimmed = false,
  displayMode = 'full',
  displayTimeRange,
  density = 'default',
  interactionMode = 'menu',
  enableMobileDirectEditAssist = false,
}: ScheduleCardProps) {
  const colors = getProdiColor(entry.prodi)
  const startTime = displayTimeRange?.startTime ?? entry.timeSlot.startTime
  const endTime = displayTimeRange?.endTime ?? entry.timeSlot.endTime
  const hasOverlap = hasOverlapWithPrayerTime(startTime, endTime)
  const isContinuation = displayMode === 'continuation'
  const isCompact = density === 'compact'
  const isDirectEdit = interactionMode === 'direct-edit'
  const isMobileDirectEditAssist = isDirectEdit && enableMobileDirectEditAssist

  const handleTouchEndForEdit = (event: TouchEvent<HTMLDivElement>) => {
    if (!isMobileDirectEditAssist) return

    const root = event.currentTarget
    const now = Date.now()
    const lastTouchAt = Number(root.dataset.lastTouchAt ?? '0')

    if (now - lastTouchAt <= TOUCH_DOUBLE_TAP_THRESHOLD_MS) {
      root.dataset.lastTouchAt = '0'
      onEdit(entry)
      return
    }

    root.dataset.lastTouchAt = String(now)
  }

  return (
    <div
      onDoubleClick={isDirectEdit ? () => onEdit(entry) : undefined}
      onTouchEnd={handleTouchEndForEdit}
      className={cn(
        `group relative z-10 flex h-full flex-col overflow-hidden rounded-md border border-l-4 shadow-sm`,
        'min-h-full',
        colors.border,
        colors.bg,
        isDragging && 'opacity-50 ring-2 ring-primary',
        isFocused && 'ring-2 ring-primary/70 animate-pulse',
        isDimmed && !isDragging && 'opacity-45 saturate-50',
        'hover:z-20 hover:shadow-md',
      )}
    >
      <div className={cn('flex h-full flex-col', isCompact ? 'p-1' : 'p-2')}>
        {isContinuation ? (
          <>
            <p
              className={cn(
                'font-semibold uppercase tracking-wide text-muted-foreground',
                isCompact ? 'text-[8.5px]' : 'text-[10px]',
              )}
            >
              Lanjutan setelah istirahat
            </p>
            <p className={cn('text-muted-foreground', isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-xs')}>
              {entry.classId} • {entry.class}
            </p>
            <div className={cn('flex items-center gap-1 text-muted-foreground', isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-xs')}>
              <Clock className={cn(isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
              <span>
                {startTime}-{endTime} • Lanjutan
              </span>
            </div>
            <div
              className={cn(
                'flex min-w-0 items-center gap-1 text-muted-foreground',
                isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-xs',
              )}
            >
              <Users className={cn(isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
              <span className="min-w-0 truncate" title={entry.lecturers.join(', ')}>
                {entry.lecturers.join(', ')}
              </span>
            </div>
          </>
        ) : (
          <>
            <div
              className={cn(
                'flex items-start gap-1',
                (!isDirectEdit || isMobileDirectEditAssist) && 'justify-between',
              )}
            >
              <h4
                className={cn(
                  'min-w-0 flex-1 line-clamp-2 font-semibold leading-tight text-foreground',
                  isCompact ? 'text-[11.5px]' : 'text-sm',
                )}
              >
                {entry.className}
              </h4>
              {!isDirectEdit && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        'shrink-0 opacity-0 group-hover:opacity-100',
                        isCompact ? 'h-4.5 w-4.5' : 'h-6 w-6',
                      )}
                    >
                      <MoreVertical className={cn(isCompact ? 'h-3 w-3' : 'h-4 w-4')} />
                      <span className="sr-only">Actions</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => onEdit(entry)}>
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onDelete(entry)}
                      className="text-destructive"
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {isMobileDirectEditAssist && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Quick edit"
                  className={cn('shrink-0 md:hidden', isCompact ? 'h-4.5 w-4.5' : 'h-6 w-6')}
                  onPointerDown={(event) => event.stopPropagation()}
                  onTouchEnd={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    onEdit(entry)
                  }}
                >
                  <MoreVertical className={cn(isCompact ? 'h-3 w-3' : 'h-4 w-4')} />
                </Button>
              )}
            </div>

            <p className={cn('text-muted-foreground', isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-0.5 text-xs')}>
              {entry.classId} • {entry.class}
            </p>

            <div className={cn('flex items-center gap-1 text-muted-foreground', isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-xs')}>
              <Clock className={cn(isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
              <span>
                {startTime}-{endTime} • {entry.sks}SKS
              </span>
            </div>

            <div
              className={cn(
                'flex min-w-0 items-center gap-1 text-muted-foreground',
                isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-xs',
              )}
            >
              <Users className={cn(isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
              <span className="min-w-0 truncate" title={entry.lecturers.join(', ')}>
                {entry.lecturers.join(', ')}
              </span>
            </div>

            <div
              className={cn(
                'flex min-w-0 items-center gap-1 text-muted-foreground',
                isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-[11px]',
              )}
            >
              <DoorOpen className={cn(isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
              <span className="min-w-0 truncate" title={entry.room}>
                Room: {entry.room}
              </span>
            </div>

            {hasOverlap && (
              <div className={cn('flex items-center gap-1 text-warning', isCompact ? 'mt-0.5 text-[9.5px]' : 'mt-1 text-xs')}>
                <AlertTriangle className={cn(isCompact ? 'h-2.5 w-2.5' : 'h-3 w-3')} />
                <span className="truncate">Overlaps with dzuhur pray...</span>
              </div>
            )}

            <div className={cn('mt-auto overflow-hidden', isCompact ? 'pt-1.5' : 'pt-2')}>
              <Badge variant="secondary" className={cn(isCompact ? 'px-1 py-0 text-[9px]' : 'text-xs')}>
                {entry.participants} peserta
              </Badge>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
