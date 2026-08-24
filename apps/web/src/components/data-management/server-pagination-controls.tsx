import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface ServerPaginationMeta {
  total: number
  totalPages: number
  hasPrevPage: boolean
  hasNextPage: boolean
}

export interface ServerPaginationControlsProps {
  meta: ServerPaginationMeta
  currentPage: number
  pageSize: number
  resourceLabel: string
  isUpdating?: boolean
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
}

export function ServerPaginationControls({
  meta,
  currentPage,
  pageSize,
  resourceLabel,
  isUpdating = false,
  onPageChange,
  onPageSizeChange,
}: ServerPaginationControlsProps) {
  const firstVisibleItem = Math.min((currentPage - 1) * pageSize + 1, meta.total)
  const lastVisibleItem = Math.min(currentPage * pageSize, meta.total)

  return (
    <div className="mt-4 flex min-w-0 flex-col gap-3 px-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-sm text-muted-foreground">
        Showing {firstVisibleItem}-{lastVisibleItem} of {meta.total}{' '}
        {resourceLabel}
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Select
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
        >
          <SelectTrigger className="w-[120px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="10">10/page</SelectItem>
            <SelectItem value="25">25/page</SelectItem>
            <SelectItem value="50">50/page</SelectItem>
            <SelectItem value="100">100/page</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(1)}
            disabled={!meta.hasPrevPage || isUpdating}
            aria-label="Go to first page"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={!meta.hasPrevPage || isUpdating}
            aria-label="Go to previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <span className="px-2 py-2 text-sm sm:px-3">
            Page {currentPage} of {meta.totalPages}
          </span>

          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={!meta.hasNextPage || isUpdating}
            aria-label="Go to next page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onPageChange(meta.totalPages)}
            disabled={!meta.hasNextPage || isUpdating}
            aria-label="Go to last page"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
