import { ScheduleGrid } from './schedule-grid'
import type { ScheduleEditSaveResult } from './schedule-edit.types'
import type { ScheduleDensity } from './schedule-density'
import type { ScheduleInteractionMode } from './schedule-interaction'
import type {
  ScheduleChangeRequestContext,
  ScheduleGridFocusRequest,
} from './schedule-grid'
import type { ScheduleData, ScheduleEntry } from '@/lib/schedule-types'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'
import scheduleData from 'data-contoh.json'

interface ScheduleGridWrapperProps {
  zoomLevel?: number
  data?: ScheduleData
  onDataChange?: (next: ScheduleData) => void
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

export function ScheduleGridWrapper({
  zoomLevel = 1,
  data,
  onDataChange,
  density = 'default',
  interactionMode = 'menu',
  enableMobileDirectEditAssist = false,
  highlightedEntryIdentities,
  dimNonHighlighted = false,
  focusRequest,
  onEntrySaveRequest,
  onScheduleChangeRequest,
  repairIssues,
}: ScheduleGridWrapperProps) {
  const fallbackData = scheduleData as unknown as ScheduleData

  return (
    <ScheduleGrid
      data={data ?? fallbackData}
      onDataChange={onDataChange ?? (() => undefined)}
      zoomLevel={zoomLevel}
      density={density}
      interactionMode={interactionMode}
      enableMobileDirectEditAssist={enableMobileDirectEditAssist}
      highlightedEntryIdentities={highlightedEntryIdentities}
      dimNonHighlighted={dimNonHighlighted}
      focusRequest={focusRequest}
      onEntrySaveRequest={onEntrySaveRequest}
      onScheduleChangeRequest={onScheduleChangeRequest}
      repairIssues={repairIssues}
    />
  )
}
