export type ScheduleDensity = 'default' | 'compact'

export const SCHEDULE_DENSITY_DIMENSIONS: Record<
  ScheduleDensity,
  {
    timeColumnWidth: number
    roomColumnWidth: number
  }
> = {
  default: {
    timeColumnWidth: 100,
    roomColumnWidth: 140,
  },
  compact: {
    timeColumnWidth: 72,
    roomColumnWidth: 98,
  },
}
