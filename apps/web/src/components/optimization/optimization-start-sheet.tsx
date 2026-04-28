import {
  ChevronDown,
  ChevronUp,
  Flame,
  ListX,
  Loader2,
  Play,
  Settings2,
  Sparkles,
  Zap,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES,
  type SAConfig,
} from '@/lib/optimization-types'
import type {
  OptimizationExpandedSections,
  SetBooleanState,
  UpdateOptimizationConfig,
} from './optimization-page.types'

interface OptimizationStartSheetProps {
  config: SAConfig
  expandedSections: OptimizationExpandedSections
  handleStartOptimization: () => void
  isStartSheetOpen: boolean
  isStartingOptimization: boolean
  setIsStartSheetOpen: SetBooleanState
  toggleSection: (section: keyof OptimizationExpandedSections) => void
  toggleTargetedOperator: (operatorName: string, enabled: boolean) => void
  updateConfig: UpdateOptimizationConfig
  updateMaxIterations: (value: number) => void
}

export function OptimizationStartSheet({
  config,
  expandedSections,
  handleStartOptimization,
  isStartSheetOpen,
  isStartingOptimization,
  setIsStartSheetOpen,
  toggleSection,
  toggleTargetedOperator,
  updateConfig,
  updateMaxIterations,
}: OptimizationStartSheetProps) {
  return (
            <Sheet open={isStartSheetOpen} onOpenChange={setIsStartSheetOpen}>
              <SheetTrigger asChild>
                <Button className="bg-gradient-to-r from-primary to-primary/90 shadow-lg shadow-primary/20">
                  <Play className="mr-2 size-4" />
                  Create Optimization
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
                <SheetHeader className="pb-4">
                  <SheetTitle className="flex items-center gap-2">
                    <Settings2 className="size-5" />
                    SA + Tabu Search Configuration
                  </SheetTitle>
                  <SheetDescription>Configure parameters for the hybrid optimization algorithm</SheetDescription>
                </SheetHeader>

                <div className="mx-4 space-y-6 pb-24">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-sm font-medium">Quick Setup</p>
                    <p className="mt-1 text-xs text-muted-foreground">Core and Tabu sections are essential. Reheating and Intensification are optional tuning knobs.</p>
                  </div>

                  {/* Core SA Parameters */}
                  <Collapsible open={expandedSections.core} onOpenChange={() => toggleSection("core")}>
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-chart-4/10">
                          <Flame className="size-4 text-chart-4" />
                        </div>
                        Core SA Parameters
                      </span>
                      {expandedSections.core ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium">Initial Temperature</Label>
                          <Input type="number" value={config.initialTemperature} onChange={(e) => updateConfig("initialTemperature", Number(e.target.value))} className="h-9 bg-secondary/30 border-border/60" />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs font-medium">Min Temperature</Label>
                          <Input type="number" value={config.minTemperature} onChange={(e) => updateConfig("minTemperature", Number(e.target.value))} className="h-9 bg-secondary/30 border-border/60" step="0.0000001" />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">Cooling Rate</Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.coolingRate}</span>
                          </div>
                          <Slider value={[config.coolingRate * 10000]} onValueChange={([v]) => updateConfig("coolingRate", v / 10000)} min={9900} max={9999} step={1} />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">Max Iterations</Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.maxIterations.toLocaleString()}</span>
                          </div>
                          <Slider value={[config.maxIterations]} onValueChange={([v]) => updateMaxIterations(v)} min={1000} max={1_000_000} step={1000} />
                          <Input type="number" value={config.maxIterations} onChange={(e) => updateMaxIterations(Number(e.target.value))} min={1_000} max={1_000_000} step={1000} className="h-9 bg-secondary/30 border-border/60" />
                        </div>

                        <div className="space-y-2">
                          <Label className="text-xs font-medium">Hard Constraint Weight</Label>
                          <Input type="number" value={config.hardConstraintWeight} onChange={(e) => updateConfig("hardConstraintWeight", Number(e.target.value))} className="h-9 bg-secondary/30 border-border/60" />
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Reheating Configuration */}
                  <Collapsible open={expandedSections.reheating} onOpenChange={() => toggleSection("reheating")}>
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-amber-500/10">
                          <Zap className="size-4 text-amber-600 dark:text-amber-400" />
                        </div>
                        Reheating
                      </span>
                      {expandedSections.reheating ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="space-y-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">Reheating Threshold</Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.reheatingThreshold}</span>
                          </div>
                          <Slider value={[config.reheatingThreshold]} onValueChange={([v]) => updateConfig("reheatingThreshold", v)} min={100} max={2000} step={50} />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">Reheating Factor</Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.reheatingFactor}</span>
                          </div>
                          <Slider value={[config.reheatingFactor]} onValueChange={([v]) => updateConfig("reheatingFactor", v)} min={10} max={500} step={10} />
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-medium">Max Reheats</Label>
                            <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.maxReheats}</span>
                          </div>
                          <Slider value={[config.maxReheats]} onValueChange={([v]) => updateConfig("maxReheats", v)} min={1} max={20} step={1} />
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Tabu Search Configuration */}
                  <Collapsible open={expandedSections.tabu} onOpenChange={() => toggleSection("tabu")}>
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-chart-5/10">
                          <ListX className="size-4 text-chart-5" />
                        </div>
                        Tabu Search
                      </span>
                      {expandedSections.tabu ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                        <Label className="text-sm font-medium">Enable Tabu Search</Label>
                        <Switch checked={config.tabuSearchEnabled} onCheckedChange={(v) => updateConfig("tabuSearchEnabled", v)} className="data-[state=checked]:bg-primary" />
                      </div>

                      {config.tabuSearchEnabled && (
                        <div className="space-y-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Tabu Tenure</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.tabuTenure}</span>
                            </div>
                            <Slider value={[config.tabuTenure]} onValueChange={([v]) => updateConfig("tabuTenure", v)} min={10} max={200} step={5} />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Max Tabu List Size</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.maxTabuListSize.toLocaleString()}</span>
                            </div>
                            <Slider value={[config.maxTabuListSize]} onValueChange={([v]) => updateConfig("maxTabuListSize", v)} min={100} max={5000} step={100} />
                          </div>

                          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                            <Label className="text-sm font-medium">Aspiration Enabled</Label>
                            <Switch checked={config.aspirationEnabled} onCheckedChange={(v) => updateConfig("aspirationEnabled", v)} className="data-[state=checked]:bg-primary" />
                          </div>
                        </div>
                      )}
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  {/* Intensification Configuration */}
                  <Collapsible open={expandedSections.intensification} onOpenChange={() => toggleSection("intensification")}>
                    <CollapsibleTrigger className="flex w-full items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted">
                      <span className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-chart-1/10">
                          <Zap className="size-4 text-chart-1" />
                        </div>
                        Intensification
                      </span>
                      {expandedSections.intensification ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </CollapsibleTrigger>

                    <CollapsibleContent className="space-y-4 pt-4">
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                        <Label className="text-sm font-medium">Enable Intensification</Label>
                        <Switch checked={config.enableIntensification} onCheckedChange={(v) => updateConfig("enableIntensification", v)} className="data-[state=checked]:bg-primary" />
                      </div>

                      {config.enableIntensification && (
                        <div className="space-y-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Intensification Iterations</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.intensificationIterations.toLocaleString()}</span>
                            </div>
                            <Slider value={[config.intensificationIterations]} onValueChange={([v]) => updateConfig("intensificationIterations", v)} min={500} max={10000} step={500} />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Max Attempts</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.maxIntensificationAttempts}</span>
                            </div>
                            <Slider value={[config.maxIntensificationAttempts]} onValueChange={([v]) => updateConfig("maxIntensificationAttempts", v)} min={1} max={10} step={1} />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Stagnation Limit</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.intensificationStagnationLimit}</span>
                            </div>
                            <Slider value={[config.intensificationStagnationLimit]} onValueChange={([v]) => updateConfig("intensificationStagnationLimit", v)} min={50} max={2000} step={50} />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Early Stop (No Best Improve)</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.intensificationEarlyStopNoBestImproveIterations}</span>
                            </div>
                            <Slider value={[config.intensificationEarlyStopNoBestImproveIterations]} onValueChange={([v]) => updateConfig("intensificationEarlyStopNoBestImproveIterations", v)} min={50} max={5000} step={50} />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Budget Fraction of Max Iterations</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{config.intensificationBudgetFractionOfMaxIterations.toFixed(2)}</span>
                            </div>
                            <Slider value={[config.intensificationBudgetFractionOfMaxIterations]} onValueChange={([v]) => updateConfig("intensificationBudgetFractionOfMaxIterations", Number(v.toFixed(2)))} min={0.01} max={1} step={0.01} />
                          </div>

                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <Label className="text-xs font-medium">Targeted Selection Rate</Label>
                              <span className="text-xs font-mono bg-muted px-2 py-1 rounded">{(config.intensificationTargetedSelectionRate * 100).toFixed(0)}%</span>
                            </div>
                            <Slider value={[config.intensificationTargetedSelectionRate]} onValueChange={([v]) => updateConfig("intensificationTargetedSelectionRate", Number(v.toFixed(2)))} min={0} max={1} step={0.05} />
                          </div>

                          <div className="space-y-2">
                            <Label className="text-xs font-medium">Start Temperature Mode</Label>
                            <Select value={config.intensificationStartTemperatureMode} onValueChange={(v) => updateConfig("intensificationStartTemperatureMode", v as SAConfig["intensificationStartTemperatureMode"])}>
                              <SelectTrigger className="h-9 w-full text-sm bg-secondary/30 border-border/60">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="phase1-end">Phase 1 End</SelectItem>
                                <SelectItem value="initial-reset">Initial Reset</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">Start Temp Multiplier</Label>
                              <Input
                                type="number"
                                min={0.01}
                                step={0.01}
                                value={config.intensificationStartTempMultiplier}
                                onChange={(event) => {
                                  const parsed = Number(event.target.value);
                                  if (Number.isFinite(parsed)) {
                                    updateConfig("intensificationStartTempMultiplier", parsed);
                                  }
                                }}
                                className="h-9"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label className="text-xs font-medium">Start Temp Cap Ratio</Label>
                              <Input
                                type="number"
                                min={0.01}
                                step={0.01}
                                value={config.intensificationStartTempCapRatio}
                                onChange={(event) => {
                                  const parsed = Number(event.target.value);
                                  if (Number.isFinite(parsed)) {
                                    updateConfig("intensificationStartTempCapRatio", parsed);
                                  }
                                }}
                                className="h-9"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                            <Label className="text-sm font-medium">Use Tabu in Intensification</Label>
                            <Switch checked={config.intensificationUseTabu} onCheckedChange={(v) => updateConfig("intensificationUseTabu", v)} className="data-[state=checked]:bg-primary" />
                          </div>

                          <div className="space-y-2">
                            <Label className="text-xs font-medium">Operator Selection Mode</Label>
                            <Select value={config.operatorSelectionMode} onValueChange={(v) => updateConfig("operatorSelectionMode", v as SAConfig["operatorSelectionMode"])}>
                              <SelectTrigger className="h-9 w-full text-sm bg-secondary/30 border-border/60">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="hybrid">Hybrid</SelectItem>
                                <SelectItem value="roulette-wheel">Roulette Wheel</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-3">
                            <Label className="text-xs font-medium">Targeted Repair Operators</Label>
                            <div className="space-y-2">
                              {DEFAULT_INTENSIFICATION_TARGETED_OPERATOR_NAMES.map((operatorName) => (
                                <label key={operatorName} className="flex items-center gap-2 text-sm cursor-pointer">
                                  <Checkbox checked={config.intensificationTargetedOperatorNames.includes(operatorName)} onCheckedChange={(checked) => toggleTargetedOperator(operatorName, checked === true)} />
                                  <span>{operatorName}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                </div>

                <SheetFooter className="sticky bottom-0 z-10 mx-4 flex-col gap-2 rounded-t-lg bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:flex-row sm:justify-end">
                  <SheetClose asChild>
                    <Button variant="outline" className="w-full sm:w-auto">
                      Cancel
                    </Button>
                  </SheetClose>
                  <Button onClick={handleStartOptimization} className="w-full bg-gradient-to-r from-primary to-primary/90 sm:w-auto" disabled={isStartingOptimization}>
                    {isStartingOptimization ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Sparkles className="mr-2 size-4" />}
                    {isStartingOptimization ? "Starting..." : "Start Optimization"}
                  </Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
  )
}
