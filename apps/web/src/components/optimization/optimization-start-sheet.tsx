import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  RotateCcw,
  Settings2,
  TimerReset,
  Zap,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type {
  GeneralSettings,
  OptimizationPreset,
  UpdateOptimizationPreferencesDto,
} from '@/integrations/api/settings'
import {
  applyOptimizationAdvancedOverrides,
  buildSparseOptimizationOverrides,
  getPresetConfig,
  type SAConfig,
} from '@/lib/optimization-types'
import { cn } from '@/lib/utils'

const PRESET_OPTIONS: Array<{
  value: OptimizationPreset
  label: string
  estimate: string
  description: string
}> = [
  {
    value: 'FAST',
    label: 'Fast',
    estimate: 'Proses paling singkat',
    description: 'Cocok untuk pengecekan cepat, validasi awal, dan percobaan singkat sebelum menjalankan optimasi yang lebih dalam.',
  },
  {
    value: 'MEDIUM',
    label: 'Medium',
    estimate: 'Durasi menengah',
    description: 'Pilihan seimbang untuk eksplorasi yang lebih stabil saat Anda ingin hasil yang lebih baik tanpa proses terlalu panjang.',
  },
  {
    value: 'SLOW',
    label: 'Slow',
    estimate: 'Eksplorasi paling panjang',
    description: 'Cocok untuk eksplorasi paling dalam ketika Anda ingin mencoba lebih banyak kemungkinan solusi.',
  },
]

function getPresetMeta(preset: OptimizationPreset) {
  return PRESET_OPTIONS.find((option) => option.value === preset) ?? PRESET_OPTIONS[0]
}

function parseOptionalNumber(value: string) {
  if (value.trim().length === 0) {
    return Number.NaN
  }

  return Number(value)
}

function parseOperatorNames(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

function buildOperatorNamesInput(value: string[]) {
  return value.join(', ')
}

function isOverridden<Key extends keyof ReturnType<typeof buildSparseOptimizationOverrides>>(
  overrides: ReturnType<typeof buildSparseOptimizationOverrides>,
  key: Key,
) {
  return Object.prototype.hasOwnProperty.call(overrides, key)
}

function OverrideBadge({ active }: { active: boolean }) {
  if (!active) return null

  return <Badge variant="secondary">Overridden</Badge>
}

function FieldShell({
  label,
  helper,
  overridden,
  children,
}: {
  label: string
  helper?: string
  overridden: boolean
  children: ReactNode
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-background/70 p-3">
      <div className="flex items-center justify-between gap-3">
        <Label className="text-sm font-medium">{label}</Label>
        <OverrideBadge active={overridden} />
      </div>
      {children}
      {helper ? <p className="text-xs text-muted-foreground">{helper}</p> : null}
    </div>
  )
}

function NumberField({
  label,
  value,
  overridden,
  helper,
  step,
  onChange,
}: {
  label: string
  value: number
  overridden: boolean
  helper?: string
  step?: number | string
  onChange: (next: number) => void
}) {
  return (
    <FieldShell label={label} overridden={overridden} helper={helper}>
      <Input
        type="number"
        value={value}
        step={step}
        onChange={(event) => {
          const nextValue = parseOptionalNumber(event.target.value)

          if (Number.isFinite(nextValue)) {
            onChange(nextValue)
          }
        }}
      />
    </FieldShell>
  )
}

interface OptimizationStartSheetProps {
  generalSettings?: GeneralSettings
  isSavingPreferences: boolean
  isStartingOptimization: boolean
  startRequestNonce?: number
  onSavePreferences: (data: UpdateOptimizationPreferencesDto) => Promise<void>
  onStartOptimization: (preset: OptimizationPreset) => Promise<void>
}

export function OptimizationStartSheet({
  generalSettings,
  isSavingPreferences,
  isStartingOptimization,
  startRequestNonce = 0,
  onSavePreferences,
  onStartOptimization,
}: OptimizationStartSheetProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)
  const [isStartDialogOpen, setIsStartDialogOpen] = useState(false)
  const [settingsPreset, setSettingsPreset] = useState<OptimizationPreset>('FAST')
  const [askBeforeStart, setAskBeforeStart] = useState(true)
  const [advancedConfig, setAdvancedConfig] = useState<SAConfig>(getPresetConfig('FAST'))
  const [selectedPreset, setSelectedPreset] = useState<OptimizationPreset>('FAST')
  const [dontAskAgain, setDontAskAgain] = useState(false)
  const lastHandledStartRequestRef = useRef(0)

  useEffect(() => {
    if (!generalSettings) return

    setSettingsPreset(generalSettings.defaultOptimizationPreset)
    setAskBeforeStart(generalSettings.askOptimizationPresetBeforeStart)
    setSelectedPreset(generalSettings.defaultOptimizationPreset)
    setAdvancedConfig(
      applyOptimizationAdvancedOverrides(
        generalSettings.defaultOptimizationPreset,
        generalSettings.optimizationAdvancedOverrides,
      ),
    )
  }, [generalSettings])

  useEffect(() => {
    if (startRequestNonce <= 0 || startRequestNonce === lastHandledStartRequestRef.current) {
      return
    }

    lastHandledStartRequestRef.current = startRequestNonce

    if (!generalSettings || isStartingOptimization || isSavingPreferences) {
      return
    }

    if (generalSettings.askOptimizationPresetBeforeStart) {
      setSelectedPreset(generalSettings.defaultOptimizationPreset)
      setDontAskAgain(false)
      setIsStartDialogOpen(true)
      return
    }

    void onStartOptimization(generalSettings.defaultOptimizationPreset)
  }, [generalSettings, isSavingPreferences, isStartingOptimization, onStartOptimization, startRequestNonce])

  const activeOverrides = useMemo(
    () => buildSparseOptimizationOverrides(advancedConfig, settingsPreset),
    [advancedConfig, settingsPreset],
  )

  const activeOverrideCount = useMemo(
    () => Object.keys(activeOverrides).length,
    [activeOverrides],
  )

  const updateAdvancedConfig = <K extends keyof SAConfig>(key: K, value: SAConfig[K]) => {
    setAdvancedConfig((current) => ({ ...current, [key]: value }))
  }

  const handlePresetChange = (nextPreset: OptimizationPreset) => {
    const currentOverrides = buildSparseOptimizationOverrides(advancedConfig, settingsPreset)
    setSettingsPreset(nextPreset)
    setAdvancedConfig(applyOptimizationAdvancedOverrides(nextPreset, currentOverrides))
  }

  const handleResetAdvanced = () => {
    setAdvancedConfig(getPresetConfig(settingsPreset))
  }

  const handleOpenStart = async () => {
    if (!generalSettings || isStartingOptimization || isSavingPreferences) {
      return
    }

    if (generalSettings.askOptimizationPresetBeforeStart) {
      setSelectedPreset(generalSettings.defaultOptimizationPreset)
      setDontAskAgain(false)
      setIsStartDialogOpen(true)
      return
    }

    await onStartOptimization(generalSettings.defaultOptimizationPreset)
  }

  const handleSaveSettings = async () => {
    await onSavePreferences({
      defaultOptimizationPreset: settingsPreset,
      askOptimizationPresetBeforeStart: askBeforeStart,
      optimizationAdvancedOverrides: activeOverrides,
    })
    setIsSettingsOpen(false)
  }

  const handleConfirmStart = async () => {
    if (dontAskAgain) {
      await onSavePreferences({
        defaultOptimizationPreset: selectedPreset,
        askOptimizationPresetBeforeStart: false,
        optimizationAdvancedOverrides: generalSettings?.optimizationAdvancedOverrides,
      })
    }

    await onStartOptimization(selectedPreset)
    setIsStartDialogOpen(false)
    setDontAskAgain(false)
  }

  const isBusy = isStartingOptimization || isSavingPreferences || !generalSettings
  const defaultPresetMeta = getPresetMeta(generalSettings?.defaultOptimizationPreset ?? 'FAST')

  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="outline"
          className="border-border/60 bg-background/80"
          disabled={isBusy}
          onClick={() => setIsSettingsOpen(true)}
        >
          <Settings2 className="mr-2 size-4" />
          Settings
        </Button>
        <Button
          className="bg-gradient-to-r from-primary to-primary/90 shadow-lg shadow-primary/20"
          disabled={isBusy}
          onClick={() => {
            void handleOpenStart();
          }}
        >
          {isStartingOptimization ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Play className="mr-2 size-4" />
          )}
          Start Optimization
        </Button>
      </div>

      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="size-5" />
              Optimization Settings
            </DialogTitle>
            <DialogDescription>
              Atur preset default global, prompt start, dan advanced overrides
              yang akan diterapkan di atas preset backend.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <Card className="border-transparent bg-muted/10 py-0 shadow-sm shadow-black/5">
              <CardContent className="space-y-5 p-5">
                <div className="space-y-1">
                  <p className="text-sm font-semibold tracking-tight">
                    General preferences
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Atur preset default dan perilaku saat memulai optimasi dari
                    halaman ini.
                  </p>
                </div>

                <div className="space-y-4 rounded-xl bg-muted/25 p-4">
                  <div className="space-y-2">
                    <Label htmlFor="default-preset">Default preset</Label>
                    <Select
                      value={settingsPreset}
                      onValueChange={(value) =>
                        handlePresetChange(value as OptimizationPreset)
                      }
                    >
                      <SelectTrigger id="default-preset" className="w-full">
                        <SelectValue placeholder="Select preset" />
                      </SelectTrigger>
                      <SelectContent>
                        {PRESET_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Default saat ini: {getPresetMeta(settingsPreset).label}.
                      Runtime tetap mengikuti baseline preset backend, lalu
                      advanced override diterapkan di atasnya.
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-background/70 px-4 py-3">
                    <div className="space-y-1">
                      <Label
                        htmlFor="ask-before-start"
                        className="text-sm font-medium"
                      >
                        Ask before start optimization
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Jika aktif, preset dipilih setiap kali memulai
                        optimization.
                      </p>
                    </div>
                    <Switch
                      id="ask-before-start"
                      checked={askBeforeStart}
                      onCheckedChange={setAskBeforeStart}
                    />
                  </div>
                </div>

                <div className="space-y-4 rounded-xl bg-background/60 p-4 shadow-inner shadow-black/5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">Advanced settings</p>
                      <p className="text-xs text-muted-foreground">
                        {activeOverrideCount} override aktif di atas preset{' '}
                        {getPresetMeta(settingsPreset).label}.
                      </p>
                    </div>
                    {activeOverrideCount > 0 ? (
                      <Badge variant="secondary">
                        {activeOverrideCount} overrides
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAdvancedOpen((current) => !current)}
                    >
                      {isAdvancedOpen ? (
                        <ChevronUp className="mr-2 size-4" />
                      ) : (
                        <ChevronDown className="mr-2 size-4" />
                      )}
                      {isAdvancedOpen
                        ? 'Hide advanced settings'
                        : 'Show advanced settings'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={activeOverrideCount === 0}
                      onClick={handleResetAdvanced}
                    >
                      <RotateCcw className="mr-2 size-4" />
                      Reset to preset defaults
                    </Button>
                  </div>

                  <div className="rounded-lg bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                    Override hanya diterapkan pada flow start berbasis preset.
                    Legacy raw-parameters payload tetap berjalan tanpa
                    dipengaruhi settings global ini.
                  </div>
                </div>
              </CardContent>
            </Card>

            {isAdvancedOpen ? (
              <div className="space-y-4">
                <Card className="mt-5 border-transparent bg-muted/10 shadow-sm shadow-black/5">
                  <CardHeader>
                    <CardTitle className="text-base">Core SA</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 p-5 pt-0">
                    <NumberField
                      label="Initial temperature"
                      value={advancedConfig.initialTemperature}
                      overridden={isOverridden(
                        activeOverrides,
                        'initialTemperature',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('initialTemperature', value)
                      }
                    />
                    <NumberField
                      label="Min temperature"
                      value={advancedConfig.minTemperature}
                      overridden={isOverridden(
                        activeOverrides,
                        'minTemperature',
                      )}
                      step="0.0000001"
                      onChange={(value) =>
                        updateAdvancedConfig('minTemperature', value)
                      }
                    />
                    <NumberField
                      label="Cooling rate"
                      value={advancedConfig.coolingRate}
                      overridden={isOverridden(activeOverrides, 'coolingRate')}
                      step="0.0001"
                      onChange={(value) =>
                        updateAdvancedConfig('coolingRate', value)
                      }
                    />
                    <NumberField
                      label="Max iterations"
                      value={advancedConfig.maxIterations}
                      overridden={isOverridden(
                        activeOverrides,
                        'maxIterations',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('maxIterations', value)
                      }
                    />
                    <NumberField
                      label="Hard constraint weight"
                      value={advancedConfig.hardConstraintWeight}
                      overridden={isOverridden(
                        activeOverrides,
                        'hardConstraintWeight',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('hardConstraintWeight', value)
                      }
                    />
                    <FieldShell
                      label="Operator selection mode"
                      overridden={isOverridden(
                        activeOverrides,
                        'operatorSelectionMode',
                      )}
                    >
                      <Select
                        value={advancedConfig.operatorSelectionMode}
                        onValueChange={(value) =>
                          updateAdvancedConfig(
                            'operatorSelectionMode',
                            value as SAConfig['operatorSelectionMode'],
                          )
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="hybrid">Hybrid</SelectItem>
                          <SelectItem value="roulette-wheel">
                            Roulette wheel
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </FieldShell>
                  </CardContent>
                </Card>

                <Card className="mt-5 border-transparent bg-muted/10 shadow-sm shadow-black/5">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Reheating & Logging
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 p-5 pt-0">
                    <NumberField
                      label="Reheating threshold"
                      value={advancedConfig.reheatingThreshold}
                      overridden={isOverridden(
                        activeOverrides,
                        'reheatingThreshold',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('reheatingThreshold', value)
                      }
                    />
                    <NumberField
                      label="Reheating factor"
                      value={advancedConfig.reheatingFactor}
                      overridden={isOverridden(
                        activeOverrides,
                        'reheatingFactor',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('reheatingFactor', value)
                      }
                    />
                    <NumberField
                      label="Max reheats"
                      value={advancedConfig.maxReheats}
                      overridden={isOverridden(activeOverrides, 'maxReheats')}
                      onChange={(value) =>
                        updateAdvancedConfig('maxReheats', value)
                      }
                    />
                    <NumberField
                      label="Log interval"
                      value={advancedConfig.logging.logInterval}
                      overridden={isOverridden(activeOverrides, 'logInterval')}
                      helper="Jumlah iterasi antar log/progress persistence ke worker history."
                      onChange={(value) =>
                        updateAdvancedConfig('logging', {
                          ...advancedConfig.logging,
                          logInterval: value,
                        })
                      }
                    />
                  </CardContent>
                </Card>

                <Card className="mt-5 border-transparent bg-muted/10 shadow-sm shadow-black/5">
                  <CardHeader>
                    <CardTitle className="text-base">Tabu Search</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 p-5 pt-0">
                    <FieldShell
                      label="Enable Tabu Search"
                      overridden={isOverridden(
                        activeOverrides,
                        'tabuSearchEnabled',
                      )}
                    >
                      <Switch
                        checked={advancedConfig.tabuSearchEnabled}
                        onCheckedChange={(value) =>
                          updateAdvancedConfig('tabuSearchEnabled', value)
                        }
                      />
                    </FieldShell>
                    <NumberField
                      label="Tabu tenure"
                      value={advancedConfig.tabuTenure}
                      overridden={isOverridden(activeOverrides, 'tabuTenure')}
                      onChange={(value) =>
                        updateAdvancedConfig('tabuTenure', value)
                      }
                    />
                    <NumberField
                      label="Max tabu list size"
                      value={advancedConfig.maxTabuListSize}
                      overridden={isOverridden(
                        activeOverrides,
                        'maxTabuListSize',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('maxTabuListSize', value)
                      }
                    />
                    <FieldShell
                      label="Aspiration enabled"
                      overridden={isOverridden(
                        activeOverrides,
                        'aspirationEnabled',
                      )}
                    >
                      <Switch
                        checked={advancedConfig.aspirationEnabled}
                        onCheckedChange={(value) =>
                          updateAdvancedConfig('aspirationEnabled', value)
                        }
                      />
                    </FieldShell>
                  </CardContent>
                </Card>

                <Card className="mt-5 border-transparent bg-muted/10 shadow-sm shadow-black/5">
                  <CardHeader>
                    <CardTitle className="text-base">Intensification</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 p-5 pt-0">
                    <FieldShell
                      label="Enable intensification"
                      overridden={isOverridden(
                        activeOverrides,
                        'enableIntensification',
                      )}
                    >
                      <Switch
                        checked={advancedConfig.enableIntensification}
                        onCheckedChange={(value) =>
                          updateAdvancedConfig('enableIntensification', value)
                        }
                      />
                    </FieldShell>
                    <NumberField
                      label="Intensification iterations"
                      value={advancedConfig.intensificationIterations}
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationIterations',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig('intensificationIterations', value)
                      }
                    />
                    <NumberField
                      label="Max intensification attempts"
                      value={advancedConfig.maxIntensificationAttempts}
                      overridden={isOverridden(
                        activeOverrides,
                        'maxIntensificationAttempts',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'maxIntensificationAttempts',
                          value,
                        )
                      }
                    />
                    <NumberField
                      label="Stagnation limit"
                      value={advancedConfig.intensificationStagnationLimit}
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationStagnationLimit',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'intensificationStagnationLimit',
                          value,
                        )
                      }
                    />
                    <FieldShell
                      label="Start temperature mode"
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationStartTemperatureMode',
                      )}
                    >
                      <Select
                        value={
                          advancedConfig.intensificationStartTemperatureMode
                        }
                        onValueChange={(value) =>
                          updateAdvancedConfig(
                            'intensificationStartTemperatureMode',
                            value as SAConfig['intensificationStartTemperatureMode'],
                          )
                        }
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="phase1-end">
                            Phase 1 end
                          </SelectItem>
                          <SelectItem value="initial-reset">
                            Initial reset
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </FieldShell>
                    <NumberField
                      label="Start temp multiplier"
                      value={advancedConfig.intensificationStartTempMultiplier}
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationStartTempMultiplier',
                      )}
                      step="0.000001"
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'intensificationStartTempMultiplier',
                          value,
                        )
                      }
                    />
                    <NumberField
                      label="Start temp cap ratio"
                      value={advancedConfig.intensificationStartTempCapRatio}
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationStartTempCapRatio',
                      )}
                      step="0.000001"
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'intensificationStartTempCapRatio',
                          value,
                        )
                      }
                    />
                    <FieldShell
                      label="Use tabu during intensification"
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationUseTabu',
                      )}
                    >
                      <Switch
                        checked={advancedConfig.intensificationUseTabu}
                        onCheckedChange={(value) =>
                          updateAdvancedConfig('intensificationUseTabu', value)
                        }
                      />
                    </FieldShell>
                    <NumberField
                      label="Targeted selection rate"
                      value={
                        advancedConfig.intensificationTargetedSelectionRate
                      }
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationTargetedSelectionRate',
                      )}
                      step="0.01"
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'intensificationTargetedSelectionRate',
                          value,
                        )
                      }
                    />
                    <NumberField
                      label="Early stop no-best-improve"
                      value={
                        advancedConfig.intensificationEarlyStopNoBestImproveIterations
                      }
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationEarlyStopNoBestImproveIterations',
                      )}
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'intensificationEarlyStopNoBestImproveIterations',
                          value,
                        )
                      }
                    />
                    <NumberField
                      label="Budget fraction of max iterations"
                      value={
                        advancedConfig.intensificationBudgetFractionOfMaxIterations
                      }
                      overridden={isOverridden(
                        activeOverrides,
                        'intensificationBudgetFractionOfMaxIterations',
                      )}
                      step="0.01"
                      onChange={(value) =>
                        updateAdvancedConfig(
                          'intensificationBudgetFractionOfMaxIterations',
                          value,
                        )
                      }
                    />
                    <div>
                      <FieldShell
                        label="Targeted operator names"
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationTargetedOperatorNames',
                        )}
                        helper="Pisahkan nama operator dengan koma atau baris baru."
                      >
                        <Textarea
                          rows={4}
                          value={buildOperatorNamesInput(
                            advancedConfig.intensificationTargetedOperatorNames,
                          )}
                          onChange={(event) =>
                            updateAdvancedConfig(
                              'intensificationTargetedOperatorNames',
                              parseOperatorNames(event.target.value),
                            )
                          }
                        />
                      </FieldShell>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSettingsOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isSavingPreferences}
              onClick={() => void handleSaveSettings()}
            >
              {isSavingPreferences ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : null}
              Save settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isStartDialogOpen} onOpenChange={setIsStartDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TimerReset className="size-5" />
              Pilih preset optimasi
            </DialogTitle>
            <DialogDescription>
              Setiap preset memakai strategi pencarian yang berbeda. Lama proses
              dan kualitas hasil dapat bervariasi tergantung kompleksitas data,
              jumlah konflik, dan kondisi optimasi saat berjalan.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 md:grid-cols-3">
            {PRESET_OPTIONS.map((option) => {
              const isSelected = selectedPreset === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  className={cn(
                    'text-left transition-transform hover:-translate-y-0.5',
                    isSelected
                      ? 'rounded-xl ring-2 ring-primary ring-offset-2 ring-offset-background'
                      : '',
                  )}
                  onClick={() => setSelectedPreset(option.value)}
                >
                  <Card
                    className={cn(
                      'h-full border-border/70 py-0',
                      isSelected
                        ? 'border-primary/60 bg-primary/5'
                        : 'bg-card/80',
                    )}
                  >
                    <CardContent className="space-y-4 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold">
                            {option.label}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {option.description}
                          </p>
                        </div>
                        {option.value === defaultPresetMeta.value ? (
                          <Badge variant="secondary">Default</Badge>
                        ) : null}
                      </div>

                      <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-sm">
                        <div className="flex items-center gap-2 font-medium">
                          <Zap className="size-4 text-primary" />
                          {option.estimate}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </button>
              );
            })}
          </div>

          <div className="flex items-start gap-3 rounded-xl border border-dashed border-border/70 bg-muted/20 px-4 py-3">
            <Checkbox
              id="dont-ask-again"
              checked={dontAskAgain}
              onCheckedChange={(checked) => setDontAskAgain(checked === true)}
            />
            <div className="space-y-1">
              <Label htmlFor="dont-ask-again" className="text-sm font-medium">
                Don&apos;t ask again
              </Label>
              <p className="text-xs text-muted-foreground">
                Start berikutnya akan langsung memakai preset{' '}
                {getPresetMeta(selectedPreset).label} sebagai default global.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsStartDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={isStartingOptimization || isSavingPreferences}
              onClick={() => void handleConfirmStart()}
            >
              {isStartingOptimization || isSavingPreferences ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Play className="mr-2 size-4" />
              )}
              Start {getPresetMeta(selectedPreset).label} optimization
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
