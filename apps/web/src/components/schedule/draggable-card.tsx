'use client'

import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import type { ScheduleEntry } from '@/lib/schedule-types'
import type { CSSProperties, ReactNode } from 'react'

interface DraggableCardProps {
  id: string
  entry: ScheduleEntry
  children: ReactNode
  style?: CSSProperties
  entryIdentity?: string
  segmentIndex?: number
}

export function DraggableCard({
  id,
  children,
  style,
  entryIdentity,
  segmentIndex,
}: DraggableCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
  })

  const dragStyle: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    cursor: isDragging ? 'grabbing' : 'grab',
    touchAction: 'none',
    ...style,
  }

  return (
    <div
      ref={setNodeRef}
      style={dragStyle}
      className="relative z-30 h-full w-full"
      data-entry-identity={entryIdentity}
      data-entry-segment-index={segmentIndex}
      {...listeners}
      {...attributes}
    >
      {children}
    </div>
  )
}
