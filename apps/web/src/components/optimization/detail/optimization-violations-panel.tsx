import { AlertTriangle, XCircle } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { ViolationsData } from '@/integrations/api/optimization/optimization.types'
import type { WorkerConstraintValidationResult } from '@/integrations/api/schedules'

export function ViolationsPanel({
  violations,
  onRefreshCurrentState,
  isRefreshing,
  currentValidation,
  checkedAt,
}: {
  violations: ViolationsData
  onRefreshCurrentState: () => Promise<void>
  isRefreshing: boolean
  currentValidation: WorkerConstraintValidationResult | null
  checkedAt: string | null
}) {
  const totalHard = violations.hard.length
  const totalSoft = violations.soft.length

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Constraint Violations Detail
          </CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void onRefreshCurrentState()
            }}
            disabled={isRefreshing}
          >
            {isRefreshing ? 'Checking...' : 'Refresh Current State'}
          </Button>
        </div>
        <CardDescription>
          Historical snapshot: {totalHard} hard violation{totalHard !== 1 ? 's' : ''} and {totalSoft} soft violation{totalSoft !== 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentValidation && (
          <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">Current Schedule Check</p>
              <p className="text-xs text-muted-foreground">
                {checkedAt ? `Checked at ${new Date(checkedAt).toLocaleString()}` : ''}
              </p>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Hard: {currentValidation.summary.hardViolationCount} • Soft: {currentValidation.summary.softViolationCount} • Score: {(currentValidation.summary.score * 100).toFixed(1)}%
            </p>
          </div>
        )}

        {/* Hard Violations */}
        {violations.hard.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-2 mb-2">
              <XCircle className="h-4 w-4 text-destructive" />
              Hard Violations
              <Badge variant="destructive" className="ml-1">{totalHard}</Badge>
            </h4>
            <div className="space-y-2">
              {violations.hard.map((v, i) => (
                <div key={i} className="p-3 rounded-lg bg-destructive/5 border border-destructive/20">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-destructive">{v.constraintName}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 break-words">{v.description}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Soft Violations */}
        {violations.soft.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Soft Violations
              <Badge variant="outline" className="ml-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                {totalSoft}
              </Badge>
            </h4>
            <div className="overflow-auto max-h-[400px] space-y-2">
              {violations.soft.map((v, i) => (
                <div key={i} className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-amber-700 dark:text-amber-400">{v.constraintName}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 break-words">{v.description}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
