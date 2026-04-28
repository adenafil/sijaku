import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'

export type ViewMode = 'grid' | 'list'
export type ScheduleViewBasis = 'class' | 'lecturer' | 'room'

export interface ScheduleSimpleProps {
  data?: ScheduleData
  optimizationId?: string
  initialBasis?: ScheduleViewBasis
  onBasisChange?: (basis: ScheduleViewBasis) => void
}

export type DraftCheckStatus =
  | 'idle'
  | 'checking'
  | 'stale'
  | 'checked-valid'
  | 'checked-invalid'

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

export interface PendingFocusTarget {
  entryIdentity: string
  day: string
  startTime: string
  room: string
}
