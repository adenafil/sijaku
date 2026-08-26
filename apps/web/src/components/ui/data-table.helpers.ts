import type { BulkDeleteResult } from '@/integrations/api/bulk-delete.types'

export function getBulkDeleteSummary(
  result: BulkDeleteResult,
  label: string,
  requested: number = result.count,
): string {
  const unavailable = Math.max(0, requested - result.count)

  if (unavailable === 0) {
    return `${result.count} ${label} deleted successfully`
  }

  return `${result.count} ${label} deleted; ${unavailable} no longer available`
}

export async function resolveBulkDeleteSelection(
  selectedIds: Iterable<string>,
  deleteItems: (ids: string[]) => Promise<BulkDeleteResult>,
) {
  const result = await deleteItems(Array.from(selectedIds))

  return {
    result,
    remainingIds: [],
  }
}
