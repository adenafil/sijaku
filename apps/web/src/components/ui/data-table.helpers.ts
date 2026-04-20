import type { BulkDeleteResult } from '@/integrations/api/bulk-delete.types'

export function getRemainingSelectedIds(
  selectedIds: Iterable<string>,
  result: BulkDeleteResult,
): string[] {
  const deletedIds = new Set(
    result.results
      .filter((item) => item.success)
      .map((item) => item.id),
  )

  return Array.from(selectedIds).filter((id) => !deletedIds.has(id))
}

export function getBulkDeleteSummary(
  result: BulkDeleteResult,
  label: string,
): string {
  if (result.failed === 0) {
    return `${result.deleted} ${label} deleted successfully`
  }

  return `${result.deleted} deleted, ${result.failed} failed`
}

export async function resolveBulkDeleteSelection(
  selectedIds: Iterable<string>,
  deleteItems: (ids: string[]) => Promise<BulkDeleteResult>,
) {
  const result = await deleteItems(Array.from(selectedIds))

  return {
    result,
    remainingIds: getRemainingSelectedIds(selectedIds, result),
  }
}
