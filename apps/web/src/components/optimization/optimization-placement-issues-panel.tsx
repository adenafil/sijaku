import { AlertTriangle, CheckCircle2, CircleX, Info } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { OptimizationPlacementIssue } from '@/integrations/api/optimization'

type OptimizationPlacementIssuesPanelProps = {
  issues?: OptimizationPlacementIssue[]
  isLoading?: boolean
  isError?: boolean
}

const ISSUE_TYPE_LABELS: Record<OptimizationPlacementIssue['type'], string> = {
  UNSCHEDULED: 'Tidak terjadwal',
  FORCED_PLACEMENT: 'Dipaksa masuk',
  ROOM_FALLBACK: 'Fallback ruangan',
  SAVE_REJECTED: 'Gagal disimpan',
  HARD_VIOLATION: 'Hard violation',
}

function formatLecturers(codes: string[]) {
  return codes.length > 0 ? codes.join(', ') : '-'
}

function formatSchedule(issue: OptimizationPlacementIssue) {
  const time = [issue.startTime, issue.endTime].filter(Boolean).join('-')
  return [issue.day, time, issue.roomCode].filter(Boolean).join(' | ') || '-'
}

function getViolationReasons(issue: OptimizationPlacementIssue) {
  const violations = issue.details?.violations
  return Array.isArray(violations)
    ? violations.filter((violation): violation is string => typeof violation === 'string')
    : []
}

export function OptimizationPlacementIssuesPanel({
  issues = [],
  isLoading = false,
  isError = false,
}: OptimizationPlacementIssuesPanelProps) {
  const blockerCount = issues.filter((issue) => issue.severity === 'BLOCKER').length
  const warningCount = issues.filter((issue) => issue.severity === 'WARNING').length

  return (
    <Card className="border-border/60 shadow-sm">
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <Info className="h-4 w-4 text-muted-foreground" />
              Hasil awal optimization
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Audit kelas yang tidak masuk jadwal atau masuk dengan kondisi bermasalah.
            </p>
          </div>

          {!isLoading && !isError ? (
            <div className="flex flex-wrap gap-2">
              <Badge variant={blockerCount > 0 ? 'destructive' : 'secondary'}>
                {blockerCount} blocker
              </Badge>
              <Badge variant="outline">{warningCount} warning</Badge>
            </div>
          ) : null}
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full rounded-md" />
            <Skeleton className="h-12 w-full rounded-md" />
          </div>
        ) : isError ? (
          <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Audit hasil awal optimization belum bisa dimuat. Jadwal tetap ditampilkan.</span>
          </div>
        ) : issues.length === 0 ? (
          <div className="flex items-start gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Semua kelas berhasil masuk jadwal.</span>
          </div>
        ) : (
          <div className="divide-y rounded-md border border-border/60">
            {issues.map((issue) => (
              <div key={issue.id} className="grid gap-3 p-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(220px,0.8fr)]">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={issue.severity === 'BLOCKER' ? 'destructive' : 'secondary'}>
                      {issue.severity === 'BLOCKER' ? (
                        <CircleX className="mr-1 h-3 w-3" />
                      ) : (
                        <AlertTriangle className="mr-1 h-3 w-3" />
                      )}
                      {issue.severity}
                    </Badge>
                    <Badge variant="outline">{ISSUE_TYPE_LABELS[issue.type]}</Badge>
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {issue.courseCode} - {issue.courseName}
                    </p>
                    <p className="text-sm text-muted-foreground">{issue.reason}</p>
                    {issue.type === 'HARD_VIOLATION' && getViolationReasons(issue).length > 1 ? (
                      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                        {getViolationReasons(issue).map((reason) => (
                          <li key={reason} className="break-words">
                            {reason}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm lg:grid-cols-1">
                  <div>
                    <dt className="text-xs uppercase text-muted-foreground">Kelas / Prodi</dt>
                    <dd>{[issue.className, issue.prodi].filter(Boolean).join(' | ') || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-muted-foreground">Dosen</dt>
                    <dd>{formatLecturers(issue.lecturerCodes)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase text-muted-foreground">Ruang / Waktu</dt>
                    <dd>{formatSchedule(issue)}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
