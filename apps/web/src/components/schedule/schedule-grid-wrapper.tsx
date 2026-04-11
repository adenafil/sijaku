import { ScheduleGrid } from './schedule-grid'
import type { ScheduleDensity } from './schedule-density'
import type { ScheduleInteractionMode } from './schedule-interaction'
import type { ScheduleData } from '@/lib/schedule-types'
import scheduleData from 'data-contoh.json'

interface ScheduleGridWrapperProps {
  zoomLevel?: number
  data?: ScheduleData
  onDataChange?: (next: ScheduleData) => void
  density?: ScheduleDensity
  interactionMode?: ScheduleInteractionMode
}

export function ScheduleGridWrapper({
  zoomLevel = 1,
  data,
  onDataChange,
  density = 'default',
  interactionMode = 'menu',
}: ScheduleGridWrapperProps) {
  const fallbackData = scheduleData as unknown as ScheduleData

  return (
    <ScheduleGrid
      data={data ?? fallbackData}
      onDataChange={onDataChange ?? (() => undefined)}
      zoomLevel={zoomLevel}
      density={density}
      interactionMode={interactionMode}
    />
  )
}
