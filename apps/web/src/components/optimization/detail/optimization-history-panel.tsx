import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { OptimizationHistoryItem } from '@/integrations/api/optimization/optimization.types'

export function HistoryPanel({ history }: { history: OptimizationHistoryItem[] }) {
  if (history.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Iteration History</CardTitle>
          <CardDescription>No history data available</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Iteration History</CardTitle>
        <CardDescription>Recorded iterations during optimization ({history.length} snapshots)</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-auto max-h-[600px]">
          <table className="w-full text-sm min-w-[1200px]">
            <thead className="bg-muted sticky top-0 z-10">
              <tr>
                <th className="text-left p-2 font-medium sticky left-0 bg-muted">Iteration</th>
                <th className="text-right p-2 font-medium">Phase</th>
                <th className="text-right p-2 font-medium">Current Cost</th>
                <th className="text-right p-2 font-medium">Best Cost</th>
                <th className="text-right p-2 font-medium">Improvement</th>
                <th className="text-right p-2 font-medium">Hard V.</th>
                <th className="text-right p-2 font-medium">Soft V.</th>
                <th className="text-right p-2 font-medium">Temperature</th>
                <th className="text-right p-2 font-medium">Tabu Hits</th>
                <th className="text-right p-2 font-medium">Tabu Size</th>
                <th className="text-right p-2 font-medium">Accepted</th>
                <th className="text-right p-2 font-medium">Rejected</th>
                <th className="text-right p-2 font-medium">Reheats</th>
                <th className="text-right p-2 font-medium">Stagnation</th>
              </tr>
            </thead>
            <tbody>
              {history.map((item, index) => (
                <tr key={index} className="border-b border-border/50 hover:bg-muted/50">
                  <td className="p-2 font-mono sticky left-0 bg-background">{item.iteration.toLocaleString()}</td>
                  <td className="p-2 text-right">
                    <Badge variant="outline" className="text-xs">
                      {item.phase ?? '-'}
                    </Badge>
                  </td>
                  <td className="p-2 text-right font-mono">{item.currentCost.toFixed(2)}</td>
                  <td className="p-2 text-right font-mono font-semibold">{item.bestCost.toFixed(2)}</td>
                  <td className="p-2 text-right">
                    <span className={item.improvement && item.improvement > 0 ? 'text-emerald-600' : 'text-muted-foreground'}>
                      {item.improvement !== undefined ? `${item.improvement.toFixed(2)}%` : '-'}
                    </span>
                  </td>
                  <td className="p-2 text-right">
                    <span className={item.hardViolations === 0 ? 'text-emerald-600' : 'text-destructive'}>
                      {item.hardViolations}
                    </span>
                  </td>
                  <td className="p-2 text-right text-amber-600">{item.softViolations}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">
                    {item.temperature.toExponential(2)}
                  </td>
                  <td className="p-2 text-right font-mono">{item.tabuHits ?? 0}</td>
                  <td className="p-2 text-right font-mono">{item.tabuListSize ?? item.tabuSize ?? 0}</td>
                  <td className="p-2 text-right font-mono text-emerald-600">{item.acceptedMoves ?? 0}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">{item.rejectedMoves ?? 0}</td>
                  <td className="p-2 text-right font-mono">{item.totalReheats ?? 0}</td>
                  <td className="p-2 text-right font-mono text-muted-foreground">{item.stagnationCount ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
