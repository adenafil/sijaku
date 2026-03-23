import { ScheduleGrid } from './schedule-grid'
import type { ScheduleData } from '@/lib/schedule-types'
import scheduleData from 'data-contoh.json'

interface ScheduleGridWrapperProps {
  zoomLevel?: number
  data?: ScheduleData
}

export function ScheduleGridWrapper({ zoomLevel = 1, data }: ScheduleGridWrapperProps) {
  // @ts-ignore
  return <ScheduleGrid initialData={data ?? scheduleData} zoomLevel={zoomLevel} />
}
