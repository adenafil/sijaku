import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  RotateCcw,
  Settings2,
  TimerReset,
  Zap,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type {
  GeneralSettings,
  OptimizationPreset,
  UpdateOptimizationPreferencesDto,
} from '@/integrations/api/settings';
import {
  applyOptimizationAdvancedOverrides,
  buildSparseOptimizationOverrides,
  getPresetConfig,
  type SAConfig,
} from '@/lib/optimization-types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  buildOptimizationSettingsDraft,
  OPTIMIZATION_SETTINGS_CLIENT_ERROR_MESSAGE,
  parseOptimizationSettingsNumberField,
  type OptimizationSettingsDraft,
  type OptimizationSettingsField,
  type OptimizationSettingsFieldErrors,
  type OptimizationSettingsNumericField,
  type OptimizationSettingsTouchedFields,
  validateOptimizationSettingsDraft,
} from './optimization-settings-validation';

const PRESET_OPTIONS: Array<{
  value: OptimizationPreset;
  label: string;
  estimate: string;
  description: string;
}> = [
  {
    value: 'FAST',
    label: 'Fast',
    estimate: 'Proses paling singkat',
    description:
      'Cocok untuk pengecekan cepat, validasi awal, dan percobaan singkat sebelum menjalankan optimasi yang lebih dalam.',
  },
  {
    value: 'MEDIUM',
    label: 'Medium',
    estimate: 'Durasi menengah',
    description:
      'Pilihan seimbang untuk eksplorasi yang lebih stabil saat Anda ingin hasil yang lebih baik tanpa proses terlalu panjang.',
  },
  {
    value: 'SLOW',
    label: 'Slow',
    estimate: 'Eksplorasi paling panjang',
    description:
      'Cocok untuk eksplorasi paling dalam ketika Anda ingin mencoba lebih banyak kemungkinan solusi.',
  },
];

function getPresetMeta(preset: OptimizationPreset) {
  return (
    PRESET_OPTIONS.find((option) => option.value === preset) ??
    PRESET_OPTIONS[0]
  );
}

function getTabuLabel(config: SAConfig) {
  return config.tabuSearchEnabled ? 'Tabu aktif' : 'Tanpa Tabu';
}

function parseOperatorNames(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function isOverridden<
  Key extends keyof ReturnType<typeof buildSparseOptimizationOverrides>,
>(overrides: ReturnType<typeof buildSparseOptimizationOverrides>, key: Key) {
  return Object.prototype.hasOwnProperty.call(overrides, key);
}

function OverrideBadge({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
      <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
      Modified
    </span>
  );
}

function FieldShell({
  label,
  helper,
  overridden,
  error,
  htmlFor,
  children,
}: {
  label: string;
  helper?: string;
  overridden: boolean;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </Label>
        <OverrideBadge active={overridden} />
      </div>
      {children}
      <p
        id={htmlFor ? `${htmlFor}-feedback` : undefined}
        role={error ? 'alert' : undefined}
        className={
          error ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'
        }
      >
        {error ?? helper ?? '\u00a0'}
      </p>
    </div>
  );
}

function NumberField({
  id,
  label,
  value,
  overridden,
  helper,
  error,
  step,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  overridden: boolean;
  helper?: string;
  error?: string;
  step?: number | string;
  onChange: (next: string) => void;
  onBlur: () => void;
}) {
  return (
    <FieldShell
      label={label}
      overridden={overridden}
      helper={helper}
      error={error}
      htmlFor={id}
    >
      <Input
        id={id}
        type="number"
        value={value}
        step={step}
        aria-describedby={`${id}-feedback`}
        aria-invalid={error ? 'true' : 'false'}
        onBlur={onBlur}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldShell>
  );
}

interface OptimizationStartSheetProps {
  generalSettings?: GeneralSettings;
  isSavingPreferences: boolean;
  isStartingOptimization: boolean;
  startRequestNonce?: number;
  onSavePreferences: (data: UpdateOptimizationPreferencesDto) => Promise<void>;
  onStartOptimization: (preset: OptimizationPreset) => Promise<void>;
}

export function OptimizationStartSheet({
  generalSettings,
  isSavingPreferences,
  isStartingOptimization,
  startRequestNonce = 0,
  onSavePreferences,
  onStartOptimization,
}: OptimizationStartSheetProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isStartDialogOpen, setIsStartDialogOpen] = useState(false);
  const [settingsPreset, setSettingsPreset] =
    useState<OptimizationPreset>('FAST');
  const [askBeforeStart, setAskBeforeStart] = useState(true);
  const [advancedConfig, setAdvancedConfig] = useState<SAConfig>(
    getPresetConfig('FAST'),
  );
  const [advancedDraft, setAdvancedDraft] = useState<OptimizationSettingsDraft>(
    buildOptimizationSettingsDraft(getPresetConfig('FAST')),
  );
  const [fieldErrors, setFieldErrors] =
    useState<OptimizationSettingsFieldErrors>({});
  const [touchedFields, setTouchedFields] =
    useState<OptimizationSettingsTouchedFields>({});
  const [selectedPreset, setSelectedPreset] =
    useState<OptimizationPreset>('FAST');
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const lastHandledStartRequestRef = useRef(0);

  useEffect(() => {
    if (!generalSettings) return;

    const nextConfig = applyOptimizationAdvancedOverrides(
      generalSettings.defaultOptimizationPreset,
      generalSettings.optimizationAdvancedOverrides,
    );

    setSettingsPreset(generalSettings.defaultOptimizationPreset);
    setAskBeforeStart(generalSettings.askOptimizationPresetBeforeStart);
    setSelectedPreset(generalSettings.defaultOptimizationPreset);
    setAdvancedConfig(nextConfig);
    setAdvancedDraft(buildOptimizationSettingsDraft(nextConfig));
    setFieldErrors({});
    setTouchedFields({});
  }, [generalSettings]);

  useEffect(() => {
    if (
      startRequestNonce <= 0 ||
      startRequestNonce === lastHandledStartRequestRef.current
    ) {
      return;
    }

    lastHandledStartRequestRef.current = startRequestNonce;

    if (!generalSettings || isStartingOptimization || isSavingPreferences) {
      return;
    }

    if (generalSettings.askOptimizationPresetBeforeStart) {
      setSelectedPreset(generalSettings.defaultOptimizationPreset);
      setDontAskAgain(false);
      setIsStartDialogOpen(true);
      return;
    }

    void onStartOptimization(generalSettings.defaultOptimizationPreset);
  }, [
    generalSettings,
    isSavingPreferences,
    isStartingOptimization,
    onStartOptimization,
    startRequestNonce,
  ]);

  const activeOverrides = useMemo(
    () => buildSparseOptimizationOverrides(advancedConfig, settingsPreset),
    [advancedConfig, settingsPreset],
  );

  const activeOverrideCount = useMemo(
    () => Object.keys(activeOverrides).length,
    [activeOverrides],
  );

  const updateAdvancedConfig = <K extends keyof SAConfig>(
    key: K,
    value: SAConfig[K],
  ) => {
    setAdvancedConfig((current) => ({ ...current, [key]: value }));
  };

  const updateNumericConfigField = (
    field: OptimizationSettingsNumericField,
    value: number,
  ) => {
    setAdvancedConfig((current) =>
      field === 'logInterval'
        ? { ...current, logging: { ...current.logging, logInterval: value } }
        : { ...current, [field]: value },
    );
  };

  const markFieldTouched = (field: OptimizationSettingsField) => {
    setTouchedFields((current) => ({ ...current, [field]: true }));
  };

  const validateAndCommitNumericField = (
    field: OptimizationSettingsNumericField,
    rawValue: string,
  ) => {
    const result = parseOptimizationSettingsNumberField(field, rawValue);

    if (!result.success) {
      setFieldErrors((current) => ({
        ...current,
        [field]: result.error.issues[0]?.message ?? 'Field tidak valid',
      }));
      return;
    }

    setFieldErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    updateNumericConfigField(field, result.data);
    setAdvancedDraft((current) => ({
      ...current,
      [field]: String(result.data),
    }));
  };

  const updateNumericDraftField = (
    field: OptimizationSettingsNumericField,
    rawValue: string,
  ) => {
    setAdvancedDraft((current) => ({ ...current, [field]: rawValue }));

    const result = parseOptimizationSettingsNumberField(field, rawValue);

    if (result.success) {
      updateNumericConfigField(field, result.data);
      setFieldErrors((current) => {
        if (!current[field]) return current;

        const next = { ...current };
        delete next[field];
        return next;
      });
    }
  };

  const getFieldError = (field: OptimizationSettingsField) =>
    touchedFields[field] ? fieldErrors[field] : undefined;

  const syncDraftToPreset = (config: SAConfig) => {
    setAdvancedConfig(config);
    setAdvancedDraft(buildOptimizationSettingsDraft(config));
    setFieldErrors({});
    setTouchedFields({});
  };

  const handlePresetChange = (nextPreset: OptimizationPreset) => {
    const currentOverrides = buildSparseOptimizationOverrides(
      advancedConfig,
      settingsPreset,
    );
    setSettingsPreset(nextPreset);
    syncDraftToPreset(
      applyOptimizationAdvancedOverrides(nextPreset, currentOverrides),
    );
  };

  const handleResetAdvanced = () => {
    syncDraftToPreset(getPresetConfig(settingsPreset));
  };

  const handleOpenStart = async () => {
    if (!generalSettings || isStartingOptimization || isSavingPreferences) {
      return;
    }

    if (generalSettings.askOptimizationPresetBeforeStart) {
      setSelectedPreset(generalSettings.defaultOptimizationPreset);
      setDontAskAgain(false);
      setIsStartDialogOpen(true);
      return;
    }

    await onStartOptimization(generalSettings.defaultOptimizationPreset);
  };

  const handleSaveSettings = async () => {
    const validation = validateOptimizationSettingsDraft(advancedDraft);

    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      setTouchedFields((current) => {
        const next = { ...current };

        for (const field of Object.keys(
          validation.fieldErrors,
        ) as Array<OptimizationSettingsField>) {
          next[field] = true;
        }

        return next;
      });
      toast.error(OPTIMIZATION_SETTINGS_CLIENT_ERROR_MESSAGE);
      return;
    }

    setFieldErrors({});
    setTouchedFields({});
    setAdvancedConfig(validation.data);
    setAdvancedDraft(buildOptimizationSettingsDraft(validation.data));

    await onSavePreferences({
      defaultOptimizationPreset: settingsPreset,
      askOptimizationPresetBeforeStart: askBeforeStart,
      optimizationAdvancedOverrides: buildSparseOptimizationOverrides(
        validation.data,
        settingsPreset,
      ),
    });
    setIsSettingsOpen(false);
  };

  const handleConfirmStart = async () => {
    if (dontAskAgain) {
      await onSavePreferences({
        defaultOptimizationPreset: selectedPreset,
        askOptimizationPresetBeforeStart: false,
        optimizationAdvancedOverrides:
          generalSettings?.optimizationAdvancedOverrides,
      });
    }

    await onStartOptimization(selectedPreset);
    setIsStartDialogOpen(false);
    setDontAskAgain(false);
  };

  const isBusy =
    isStartingOptimization || isSavingPreferences || !generalSettings;
  const defaultPresetMeta = getPresetMeta(
    generalSettings?.defaultOptimizationPreset ?? 'FAST',
  );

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
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
          <DialogHeader className="shrink-0 border-b px-4 py-5 sm:px-6">
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="size-5" />
              Optimization Settings
            </DialogTitle>
            <DialogDescription>
              Atur preset default global, prompt start, dan advanced overrides
              yang akan diterapkan di atas preset backend.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
            <div className="space-y-8">
              <section
                className="space-y-4"
                aria-labelledby="general-preferences-heading"
              >
                <div className="space-y-1">
                  <h2
                    id="general-preferences-heading"
                    className="text-sm font-semibold tracking-tight"
                  >
                    General preferences
                  </h2>
                  <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
                    Atur preset default dan perilaku saat memulai optimasi dari
                    halaman ini.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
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
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Default saat ini: {getPresetMeta(settingsPreset).label}.
                      Runtime tetap mengikuti baseline preset backend, lalu
                      advanced override diterapkan di atasnya.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border border-border/60 bg-muted/20 px-3 py-3">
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
              </section>

              <section
                className="space-y-4 border-t pt-6"
                aria-labelledby="advanced-settings-heading"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2
                      id="advanced-settings-heading"
                      className="text-sm font-semibold"
                    >
                      Advanced settings
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {activeOverrideCount} override aktif di atas preset{' '}
                      {getPresetMeta(settingsPreset).label}.
                    </p>
                    {activeOverrideCount > 0 ? (
                      <Badge variant="outline" className="mt-2">
                        {activeOverrideCount} overrides
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                      Reset overrides
                    </Button>
                  </div>
                </div>

                <div className="rounded-lg border border-dashed border-border/70 bg-muted/25 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                  Override hanya diterapkan pada flow start berbasis preset.
                  Legacy raw-parameters payload tetap berjalan tanpa dipengaruhi
                  settings global ini.
                </div>
              </section>

              {isAdvancedOpen ? (
                <div className="space-y-6">
                  <Card className="border-border/60 bg-muted/10 shadow-none">
                    <CardHeader className="px-4 pb-3 pt-4 sm:px-5">
                      <CardTitle className="text-base">Core SA</CardTitle>
                      <CardDescription>
                        Parameter utama simulated annealing.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-x-5 gap-y-4 px-4 pb-5 sm:grid-cols-2 sm:px-5">
                      <NumberField
                        id="initial-temperature"
                        label="Initial temperature"
                        value={advancedDraft.initialTemperature}
                        overridden={isOverridden(
                          activeOverrides,
                          'initialTemperature',
                        )}
                        error={getFieldError('initialTemperature')}
                        onBlur={() => {
                          markFieldTouched('initialTemperature');
                          validateAndCommitNumericField(
                            'initialTemperature',
                            advancedDraft.initialTemperature,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('initialTemperature', value)
                        }
                      />
                      <NumberField
                        id="min-temperature"
                        label="Min temperature"
                        value={advancedDraft.minTemperature}
                        overridden={isOverridden(
                          activeOverrides,
                          'minTemperature',
                        )}
                        error={getFieldError('minTemperature')}
                        step="0.0000001"
                        onBlur={() => {
                          markFieldTouched('minTemperature');
                          validateAndCommitNumericField(
                            'minTemperature',
                            advancedDraft.minTemperature,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('minTemperature', value)
                        }
                      />
                      <NumberField
                        id="cooling-rate"
                        label="Cooling rate"
                        value={advancedDraft.coolingRate}
                        overridden={isOverridden(
                          activeOverrides,
                          'coolingRate',
                        )}
                        error={getFieldError('coolingRate')}
                        step="0.0001"
                        onBlur={() => {
                          markFieldTouched('coolingRate');
                          validateAndCommitNumericField(
                            'coolingRate',
                            advancedDraft.coolingRate,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('coolingRate', value)
                        }
                      />
                      <NumberField
                        id="max-iterations"
                        label="Max iterations"
                        value={advancedDraft.maxIterations}
                        overridden={isOverridden(
                          activeOverrides,
                          'maxIterations',
                        )}
                        error={getFieldError('maxIterations')}
                        onBlur={() => {
                          markFieldTouched('maxIterations');
                          validateAndCommitNumericField(
                            'maxIterations',
                            advancedDraft.maxIterations,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('maxIterations', value)
                        }
                      />
                      <NumberField
                        id="hard-constraint-weight"
                        label="Hard constraint weight"
                        value={advancedDraft.hardConstraintWeight}
                        overridden={isOverridden(
                          activeOverrides,
                          'hardConstraintWeight',
                        )}
                        error={getFieldError('hardConstraintWeight')}
                        onBlur={() => {
                          markFieldTouched('hardConstraintWeight');
                          validateAndCommitNumericField(
                            'hardConstraintWeight',
                            advancedDraft.hardConstraintWeight,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('hardConstraintWeight', value)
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
                          value={advancedDraft.operatorSelectionMode}
                          onValueChange={(value) => {
                            setAdvancedDraft((current) => ({
                              ...current,
                              operatorSelectionMode:
                                value as SAConfig['operatorSelectionMode'],
                            }));
                            updateAdvancedConfig(
                              'operatorSelectionMode',
                              value as SAConfig['operatorSelectionMode'],
                            );
                          }}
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

                  <Card className="border-border/60 bg-muted/10 shadow-none">
                    <CardHeader className="px-4 pb-3 pt-4 sm:px-5">
                      <CardTitle className="text-base">
                        Reheating & Logging
                      </CardTitle>
                      <CardDescription>
                        Atur pengulangan suhu dan pencatatan progress.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-x-5 gap-y-4 px-4 pb-5 sm:grid-cols-2 sm:px-5">
                      <NumberField
                        id="reheating-threshold"
                        label="Reheating threshold"
                        value={advancedDraft.reheatingThreshold}
                        overridden={isOverridden(
                          activeOverrides,
                          'reheatingThreshold',
                        )}
                        error={getFieldError('reheatingThreshold')}
                        onBlur={() => {
                          markFieldTouched('reheatingThreshold');
                          validateAndCommitNumericField(
                            'reheatingThreshold',
                            advancedDraft.reheatingThreshold,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('reheatingThreshold', value)
                        }
                      />
                      <NumberField
                        id="reheating-factor"
                        label="Reheating factor"
                        value={advancedDraft.reheatingFactor}
                        overridden={isOverridden(
                          activeOverrides,
                          'reheatingFactor',
                        )}
                        error={getFieldError('reheatingFactor')}
                        onBlur={() => {
                          markFieldTouched('reheatingFactor');
                          validateAndCommitNumericField(
                            'reheatingFactor',
                            advancedDraft.reheatingFactor,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('reheatingFactor', value)
                        }
                      />
                      <NumberField
                        id="max-reheats"
                        label="Max reheats"
                        value={advancedDraft.maxReheats}
                        overridden={isOverridden(activeOverrides, 'maxReheats')}
                        error={getFieldError('maxReheats')}
                        onBlur={() => {
                          markFieldTouched('maxReheats');
                          validateAndCommitNumericField(
                            'maxReheats',
                            advancedDraft.maxReheats,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('maxReheats', value)
                        }
                      />
                      <NumberField
                        id="log-interval"
                        label="Log interval"
                        value={advancedDraft.logInterval}
                        overridden={isOverridden(
                          activeOverrides,
                          'logInterval',
                        )}
                        helper="Jumlah iterasi antar log/progress persistence ke worker history."
                        error={getFieldError('logInterval')}
                        onBlur={() => {
                          markFieldTouched('logInterval');
                          validateAndCommitNumericField(
                            'logInterval',
                            advancedDraft.logInterval,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('logInterval', value)
                        }
                      />
                    </CardContent>
                  </Card>

                  <Card className="border-border/60 bg-muted/10 shadow-none">
                    <CardHeader className="px-4 pb-3 pt-4 sm:px-5">
                      <CardTitle className="text-base">Tabu Search</CardTitle>
                      <CardDescription>
                        Parameter pencarian tabu untuk menghindari solusi
                        berulang.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid gap-x-5 gap-y-4 px-4 pb-5 sm:grid-cols-2 sm:px-5">
                      <FieldShell
                        label="Enable Tabu Search"
                        overridden={isOverridden(
                          activeOverrides,
                          'tabuSearchEnabled',
                        )}
                      >
                        <Switch
                          checked={advancedDraft.tabuSearchEnabled}
                          onCheckedChange={(value) => {
                            setAdvancedDraft((current) => ({
                              ...current,
                              tabuSearchEnabled: value,
                            }));
                            updateAdvancedConfig('tabuSearchEnabled', value);
                          }}
                        />
                      </FieldShell>
                      <NumberField
                        id="tabu-tenure"
                        label="Tabu tenure"
                        value={advancedDraft.tabuTenure}
                        overridden={isOverridden(activeOverrides, 'tabuTenure')}
                        error={getFieldError('tabuTenure')}
                        onBlur={() => {
                          markFieldTouched('tabuTenure');
                          validateAndCommitNumericField(
                            'tabuTenure',
                            advancedDraft.tabuTenure,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('tabuTenure', value)
                        }
                      />
                      <NumberField
                        id="max-tabu-list-size"
                        label="Max tabu list size"
                        value={advancedDraft.maxTabuListSize}
                        overridden={isOverridden(
                          activeOverrides,
                          'maxTabuListSize',
                        )}
                        error={getFieldError('maxTabuListSize')}
                        onBlur={() => {
                          markFieldTouched('maxTabuListSize');
                          validateAndCommitNumericField(
                            'maxTabuListSize',
                            advancedDraft.maxTabuListSize,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField('maxTabuListSize', value)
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
                          checked={advancedDraft.aspirationEnabled}
                          onCheckedChange={(value) => {
                            setAdvancedDraft((current) => ({
                              ...current,
                              aspirationEnabled: value,
                            }));
                            updateAdvancedConfig('aspirationEnabled', value);
                          }}
                        />
                      </FieldShell>
                    </CardContent>
                  </Card>

                  <Card className="hidden mt-5 border-transparent bg-muted/10 shadow-sm shadow-black/5">
                    <CardHeader>
                      <CardTitle className="text-base">
                        Intensification
                      </CardTitle>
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
                          checked={advancedDraft.enableIntensification}
                          onCheckedChange={(value) => {
                            setAdvancedDraft((current) => ({
                              ...current,
                              enableIntensification: value,
                            }));
                            updateAdvancedConfig(
                              'enableIntensification',
                              value,
                            );
                          }}
                        />
                      </FieldShell>
                      <NumberField
                        id="intensification-iterations"
                        label="Intensification iterations"
                        value={advancedDraft.intensificationIterations}
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationIterations',
                        )}
                        error={getFieldError('intensificationIterations')}
                        onBlur={() => {
                          markFieldTouched('intensificationIterations');
                          validateAndCommitNumericField(
                            'intensificationIterations',
                            advancedDraft.intensificationIterations,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
                            'intensificationIterations',
                            value,
                          )
                        }
                      />
                      <NumberField
                        id="max-intensification-attempts"
                        label="Max intensification attempts"
                        value={advancedDraft.maxIntensificationAttempts}
                        overridden={isOverridden(
                          activeOverrides,
                          'maxIntensificationAttempts',
                        )}
                        error={getFieldError('maxIntensificationAttempts')}
                        onBlur={() => {
                          markFieldTouched('maxIntensificationAttempts');
                          validateAndCommitNumericField(
                            'maxIntensificationAttempts',
                            advancedDraft.maxIntensificationAttempts,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
                            'maxIntensificationAttempts',
                            value,
                          )
                        }
                      />
                      <NumberField
                        id="intensification-stagnation-limit"
                        label="Stagnation limit"
                        value={advancedDraft.intensificationStagnationLimit}
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationStagnationLimit',
                        )}
                        error={getFieldError('intensificationStagnationLimit')}
                        onBlur={() => {
                          markFieldTouched('intensificationStagnationLimit');
                          validateAndCommitNumericField(
                            'intensificationStagnationLimit',
                            advancedDraft.intensificationStagnationLimit,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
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
                            advancedDraft.intensificationStartTemperatureMode
                          }
                          onValueChange={(value) => {
                            setAdvancedDraft((current) => ({
                              ...current,
                              intensificationStartTemperatureMode:
                                value as SAConfig['intensificationStartTemperatureMode'],
                            }));
                            updateAdvancedConfig(
                              'intensificationStartTemperatureMode',
                              value as SAConfig['intensificationStartTemperatureMode'],
                            );
                          }}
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
                        id="intensification-start-temp-multiplier"
                        label="Start temp multiplier"
                        value={advancedDraft.intensificationStartTempMultiplier}
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationStartTempMultiplier',
                        )}
                        error={getFieldError(
                          'intensificationStartTempMultiplier',
                        )}
                        step="0.000001"
                        onBlur={() => {
                          markFieldTouched(
                            'intensificationStartTempMultiplier',
                          );
                          validateAndCommitNumericField(
                            'intensificationStartTempMultiplier',
                            advancedDraft.intensificationStartTempMultiplier,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
                            'intensificationStartTempMultiplier',
                            value,
                          )
                        }
                      />
                      <NumberField
                        id="intensification-start-temp-cap-ratio"
                        label="Start temp cap ratio"
                        value={advancedDraft.intensificationStartTempCapRatio}
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationStartTempCapRatio',
                        )}
                        error={getFieldError(
                          'intensificationStartTempCapRatio',
                        )}
                        step="0.000001"
                        onBlur={() => {
                          markFieldTouched('intensificationStartTempCapRatio');
                          validateAndCommitNumericField(
                            'intensificationStartTempCapRatio',
                            advancedDraft.intensificationStartTempCapRatio,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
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
                          checked={advancedDraft.intensificationUseTabu}
                          onCheckedChange={(value) => {
                            setAdvancedDraft((current) => ({
                              ...current,
                              intensificationUseTabu: value,
                            }));
                            updateAdvancedConfig(
                              'intensificationUseTabu',
                              value,
                            );
                          }}
                        />
                      </FieldShell>
                      <NumberField
                        id="intensification-targeted-selection-rate"
                        label="Targeted selection rate"
                        value={
                          advancedDraft.intensificationTargetedSelectionRate
                        }
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationTargetedSelectionRate',
                        )}
                        error={getFieldError(
                          'intensificationTargetedSelectionRate',
                        )}
                        step="0.01"
                        onBlur={() => {
                          markFieldTouched(
                            'intensificationTargetedSelectionRate',
                          );
                          validateAndCommitNumericField(
                            'intensificationTargetedSelectionRate',
                            advancedDraft.intensificationTargetedSelectionRate,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
                            'intensificationTargetedSelectionRate',
                            value,
                          )
                        }
                      />
                      <NumberField
                        id="intensification-early-stop-no-best-improve"
                        label="Early stop no-best-improve"
                        value={
                          advancedDraft.intensificationEarlyStopNoBestImproveIterations
                        }
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationEarlyStopNoBestImproveIterations',
                        )}
                        error={getFieldError(
                          'intensificationEarlyStopNoBestImproveIterations',
                        )}
                        onBlur={() => {
                          markFieldTouched(
                            'intensificationEarlyStopNoBestImproveIterations',
                          );
                          validateAndCommitNumericField(
                            'intensificationEarlyStopNoBestImproveIterations',
                            advancedDraft.intensificationEarlyStopNoBestImproveIterations,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
                            'intensificationEarlyStopNoBestImproveIterations',
                            value,
                          )
                        }
                      />
                      <NumberField
                        id="intensification-budget-fraction-of-max-iterations"
                        label="Budget fraction of max iterations"
                        value={
                          advancedDraft.intensificationBudgetFractionOfMaxIterations
                        }
                        overridden={isOverridden(
                          activeOverrides,
                          'intensificationBudgetFractionOfMaxIterations',
                        )}
                        error={getFieldError(
                          'intensificationBudgetFractionOfMaxIterations',
                        )}
                        step="0.01"
                        onBlur={() => {
                          markFieldTouched(
                            'intensificationBudgetFractionOfMaxIterations',
                          );
                          validateAndCommitNumericField(
                            'intensificationBudgetFractionOfMaxIterations',
                            advancedDraft.intensificationBudgetFractionOfMaxIterations,
                          );
                        }}
                        onChange={(value) =>
                          updateNumericDraftField(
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
                            value={
                              advancedDraft.intensificationTargetedOperatorNames
                            }
                            onChange={(event) => {
                              setAdvancedDraft((current) => ({
                                ...current,
                                intensificationTargetedOperatorNames:
                                  event.target.value,
                              }));
                              updateAdvancedConfig(
                                'intensificationTargetedOperatorNames',
                                parseOperatorNames(event.target.value),
                              );
                            }}
                          />
                        </FieldShell>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ) : null}
            </div>
          </div>

          <DialogFooter className="shrink-0 border-t bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:px-6">
            <Button
              className="w-full sm:w-auto"
              variant="outline"
              onClick={() => setIsSettingsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="w-full sm:w-auto"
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
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden sm:max-w-2xl">
          <DialogHeader className="shrink-0">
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

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain">
            <div className="grid gap-3 md:grid-cols-3">
              {PRESET_OPTIONS.map((option) => {
                const isSelected = selectedPreset === option.value;
                const effectiveConfig = applyOptimizationAdvancedOverrides(
                  option.value,
                  activeOverrides,
                );
                const tabuLabel = getTabuLabel(effectiveConfig);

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
                          <div className="flex shrink-0 flex-col items-end gap-2">
                            {option.value === defaultPresetMeta.value ? (
                              <Badge variant="secondary">Default</Badge>
                            ) : null}
                            <Badge
                              variant={
                                tabuLabel === 'Tabu aktif'
                                  ? 'default'
                                  : 'outline'
                              }
                            >
                              {tabuLabel}
                            </Badge>
                          </div>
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
          </div>

          <DialogFooter className="shrink-0 border-t pt-4">
            <Button
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => setIsStartDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="w-full sm:w-auto"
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
