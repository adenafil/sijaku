import { ScheduleGrid } from './schedule-grid'
import type { ScheduleData } from '@/lib/schedule-types'
import scheduleData from 'data-contoh.json'

interface ScheduleGridWrapperProps {
  zoomLevel?: number
  data?: ScheduleData
  onDataChange?: (next: ScheduleData) => void
}

export function ScheduleGridWrapper({ zoomLevel = 1, data, onDataChange }: ScheduleGridWrapperProps) {
  const fallbackData = scheduleData as unknown as ScheduleData

  return (
    <ScheduleGrid
      data={data ?? fallbackData}
      onDataChange={onDataChange ?? (() => undefined)}
      zoomLevel={zoomLevel}
    />
  )
}
