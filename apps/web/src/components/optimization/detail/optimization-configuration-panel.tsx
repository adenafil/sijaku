import { CheckCircle2, Flame, Hash, Thermometer, XCircle, Zap } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function ConfigurationPanel({ config }: { config?: object }) {
  if (!config) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Configuration</CardTitle>
          <CardDescription>No configuration data available</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const configGroups = [
    {
      title: 'Simulated Annealing',
      icon: Thermometer,
      items: [
        { key: 'initialTemperature', label: 'Initial Temperature', format: 'number' },
        { key: 'minTemperature', label: 'Min Temperature', format: 'scientific' },
        { key: 'coolingRate', label: 'Cooling Rate', format: 'decimal' },
        { key: 'maxIterations', label: 'Max Iterations', format: 'number' },
        { key: 'hardConstraintWeight', label: 'Hard Constraint Weight', format: 'number' },
      ]
    },
    {
      title: 'Reheating',
      icon: Flame,
      items: [
        { key: 'reheatingThreshold', label: 'Reheating Threshold', format: 'number' },
        { key: 'reheatingFactor', label: 'Reheating Factor', format: 'number' },
        { key: 'maxReheats', label: 'Max Reheats', format: 'number' },
      ]
    },
    {
      title: 'Tabu Search',
      icon: Hash,
      items: [
        { key: 'tabuSearchEnabled', label: 'Tabu Search', format: 'boolean' },
        { key: 'tabuTenure', label: 'Tabu Tenure', format: 'number' },
        { key: 'maxTabuListSize', label: 'Max Tabu List Size', format: 'number' },
        { key: 'aspirationEnabled', label: 'Aspiration', format: 'boolean' },
      ]
    },
    {
      title: 'Intensification',
      icon: Zap,
      items: [
        { key: 'enableIntensification', label: 'Intensification', format: 'boolean' },
        { key: 'intensificationIterations', label: 'Intensification Iterations', format: 'number' },
        { key: 'maxIntensificationAttempts', label: 'Max Attempts', format: 'number' },
        { key: 'intensificationStagnationLimit', label: 'Stagnation Limit', format: 'number' },
        { key: 'intensificationStartTemperatureMode', label: 'Start Temperature Mode', format: 'string' },
        { key: 'intensificationStartTempMultiplier', label: 'Start Temp Multiplier', format: 'decimal' },
        { key: 'intensificationStartTempCapRatio', label: 'Start Temp Cap Ratio', format: 'decimal' },
        { key: 'intensificationUseTabu', label: 'Use Tabu', format: 'boolean' },
        { key: 'intensificationTargetedSelectionRate', label: 'Targeted Selection Rate', format: 'percentage' },
        { key: 'intensificationEarlyStopNoBestImproveIterations', label: 'Early Stop Iterations', format: 'number' },
        { key: 'intensificationBudgetFractionOfMaxIterations', label: 'Budget Fraction', format: 'percentage' },
        { key: 'operatorSelectionMode', label: 'Operator Selection Mode', format: 'string' },
        { key: 'intensificationTargetedOperatorNames', label: 'Targeted Operators', format: 'list' },
      ]
    },
  ]

  return (
    <div className="space-y-6">
      {configGroups.map((group) => (
        <Card key={group.title}>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <group.icon className="h-4 w-4" />
              {group.title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {group.items.map((item) => {
                const value = (config as Record<string, unknown>)[item.key]
                if (value === undefined) return null
                
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="text-xs text-muted-foreground">{item.label}</div>
                    <div className="font-medium">
                      {item.format === 'boolean' ? (
                        value ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Enabled
                          </span>
                        ) : (
                          <span className="text-muted-foreground flex items-center gap-1">
                            <XCircle className="h-3 w-3" /> Disabled
                          </span>
                        )
                      ) : item.format === 'scientific' ? (
                        Number(value).toExponential(1)
                      ) : item.format === 'decimal' ? (
                        Number(value).toFixed(4)
                      ) : item.format === 'percentage' ? (
                        `${(Number(value) * 100).toFixed(2)}%`
                      ) : item.format === 'string' ? (
                        String(value)
                      ) : item.format === 'list' ? (
                        Array.isArray(value) && value.length > 0
                          ? value.join(', ')
                          : '-'
                      ) : (
                        Number(value).toLocaleString()
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
