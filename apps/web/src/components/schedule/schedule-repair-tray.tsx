'use client'

import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { AlertTriangle, GripVertical, Info } from 'lucide-react'
import type { CSSProperties } from 'react'

import { Badge } from '@/components/ui/badge'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'
import { cn } from '@/lib/utils'

export const REPAIR_DRAG_PREFIX = 'repair-issue:'

type ScheduleRepairTrayProps = {
  issues?: OptimizationPlacementIssue[]
}

type RepairIssueCardProps = {
  issue: OptimizationPlacementIssue
  overlay?: boolean
}

const ISSUE_LABELS: Record<OptimizationPlacementIssue['type'], string> = {
  UNSCHEDULED: 'Tidak terjadwal',
  FORCED_PLACEMENT: 'Dipaksa masuk',
  ROOM_FALLBACK: 'Fallback ruangan',
  SAVE_REJECTED: 'Gagal disimpan',
  HARD_VIOLATION: 'Hard violation',
}

function formatSchedule(issue: OptimizationPlacementIssue) {
  const time = [issue.startTime, issue.endTime].filter(Boolean).join('-')
  return [issue.day, time, issue.roomCode].filter(Boolean).join(' | ') || 'Belum ditempatkan'
}

function RepairIssueCardContent({
  issue,
  isDragging = false,
  isDraggable = true,
}: {
  issue: OptimizationPlacementIssue
  isDragging?: boolean
  isDraggable?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-md border bg-card p-3 text-sm shadow-sm',
        issue.severity === 'BLOCKER' ? 'border-destructive/30' : 'border-border/60',
        isDragging && 'opacity-50',
        !isDraggable && 'opacity-60',
      )}
    >
      <div className="flex items-start gap-2">
        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={issue.severity === 'BLOCKER' ? 'destructive' : 'secondary'} className="text-[10px]">
              {issue.severity}
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              {ISSUE_LABELS[issue.type]}
            </Badge>
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 font-medium leading-tight">
              {issue.courseCode} - {issue.courseName}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {[issue.className, issue.prodi].filter(Boolean).join(' | ') || '-'}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">{formatSchedule(issue)}</p>
          {!isDraggable ? (
            <p className="flex items-start gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              {issue.repair?.disabledReason ?? 'Issue ini belum bisa di-drag.'}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function RepairIssueCard({ issue }: RepairIssueCardProps) {
  const isDraggable = issue.repair?.draggable === true
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `${REPAIR_DRAG_PREFIX}${issue.id}`,
    disabled: !isDraggable,
  })

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    cursor: isDraggable ? (isDragging ? 'grabbing' : 'grab') : 'not-allowed',
    touchAction: 'none',
  }

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <RepairIssueCardContent issue={issue} isDragging={isDragging} isDraggable={isDraggable} />
    </div>
  )
}

export function ScheduleRepairOverlay({ issue }: { issue: OptimizationPlacementIssue }) {
  return (
    <div className="w-72 opacity-90">
      <RepairIssueCardContent issue={issue} />
    </div>
  )
}

export function ScheduleRepairTray({ issues = [] }: ScheduleRepairTrayProps) {
  const repairIssues = issues.filter((issue) => issue.severity === 'BLOCKER')

  return (
    <aside className="w-full shrink-0 rounded-lg border border-border/60 bg-muted/10 p-3 lg:w-80">
      <div className="mb-3 flex items-start gap-2">
        <Info className="mt-0.5 h-4 w-4 text-muted-foreground" />
        <div>
          <h3 className="text-sm font-semibold">Repair queue</h3>
          <p className="text-xs text-muted-foreground">Drag blocker ke slot timetable untuk membuat draft perbaikan.</p>
        </div>
      </div>

      {repairIssues.length === 0 ? (
        <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          Tidak ada blocker aktif.
        </p>
      ) : (
        <div className="max-h-[640px] space-y-2 overflow-y-auto pr-1">
          {repairIssues.map((issue) => (
            <RepairIssueCard key={issue.id} issue={issue} />
          ))}
        </div>
      )}
    </aside>
  )
}
