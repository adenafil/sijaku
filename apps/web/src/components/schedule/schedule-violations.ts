import type { WorkerViolation } from '@/integrations/api/schedules'

export type GroupedViolation = {
  name: string
  count: number
  descriptions: string[]
}

/**
 * Groups worker constraint violations by constraint name while preserving a
 * short sample of descriptions for the validation dialog.
 */
export function groupViolations(items: WorkerViolation[]): GroupedViolation[] {
  const grouped = new Map<string, { count: number; descriptions: Set<string> }>()

  for (const item of items) {
    const increment = item.count ?? 1
    const bucket = grouped.get(item.constraintName)
    if (bucket) {
      bucket.count += increment
      if (bucket.descriptions.size < 3 && item.description) {
        bucket.descriptions.add(item.description)
      }
    } else {
      const descriptions = new Set<string>()
      if (item.description) descriptions.add(item.description)
      grouped.set(item.constraintName, {
        count: increment,
        descriptions,
      })
    }
  }

  return Array.from(grouped.entries())
    .map(([name, value]) => ({
      name,
      count: value.count,
      descriptions: Array.from(value.descriptions),
    }))
    .sort((a, b) => b.count - a.count)
}

export function sumViolationCount(items: WorkerViolation[]): number {
  return items.reduce((total, item) => total + (item.count ?? 1), 0)
}
