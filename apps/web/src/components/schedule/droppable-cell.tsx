import { useDroppable } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import type { CSSProperties, ReactNode } from 'react'

interface DroppableCellProps {
  id: string
  children?: ReactNode
  className?: string
  dropPreview?: 'valid' | 'invalid'
  style?: CSSProperties
}

export function DroppableCell({ id, children, className, dropPreview, style }: DroppableCellProps) {
  const { isOver, setNodeRef } = useDroppable({
    id,
  })

  return (
    <div
      ref={setNodeRef}
      data-droppable-id={id}
      style={style}
      className={cn(
        className,
        isOver && dropPreview === 'valid' && 'bg-emerald-500/10 ring-2 ring-emerald-500/50 ring-inset',
        isOver && dropPreview === 'invalid' && 'bg-destructive/10 ring-2 ring-destructive/50 ring-inset',
        isOver && !dropPreview && 'bg-primary/10 ring-2 ring-primary/50 ring-inset',
      )}
    >
      {children}
    </div>
  )
}
