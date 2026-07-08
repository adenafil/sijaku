import type { ReactNode } from 'react'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'

export type ViewMode = 'grid' | 'list'
export type ScheduleViewBasis = 'class' | 'lecturer' | 'room'

export interface ScheduleSimpleProps {
  data?: ScheduleData
  optimizationId?: string
  initialBasis?: ScheduleViewBasis
  onBasisChange?: (basis: ScheduleViewBasis) => void
  footer?: ReactNode
  repairIssues?: OptimizationPlacementIssue[]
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
