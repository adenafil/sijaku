import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  applyOptimizationAdvancedOverrides,
  buildOptimizationParamsPayload,
  buildSparseOptimizationOverrides,
  getPresetConfig,
} from '@/lib/optimization-types';
import {
  AlgorithmType,
  type OptimizationPreset,
  OptimizationStatus,
  type OptimizationResult,
} from '@/integrations/api/optimization/optimization.types';
import {
  isOptimizationTerminal,
  selectReplacementActiveOptimization,
  selectNewestActiveOptimization,
  toggleTargetedOperatorName,
  transformToOptimizationListItems,
} from './use-optimization-page-state';

const componentsDir = resolve(import.meta.dirname, '..');
const optimizationPageSource = readFileSync(
  resolve(componentsDir, 'optimization.tsx'),
  'utf8',
);
const optimizationDialogSource = readFileSync(
  resolve(componentsDir, 'optimization/optimization-start-sheet.tsx'),
  'utf8',
);

function createOptimization(
  id: string,
  status: OptimizationStatus,
  createdAt: string,
): OptimizationResult {
  return {
    id,
    name: `Optimization ${id}`,
    status,
    createdAt: new Date(createdAt),
    updatedAt: new Date(createdAt),
    algorithm: AlgorithmType.HYBRID,
    algorithmType: AlgorithmType.HYBRID,
    parameters: {},
    config: {},
  } as OptimizationResult;
}

describe('optimization page helpers', () => {
  it('selects the newest running or pending optimization as active', () => {
    const selected = selectNewestActiveOptimization([
      createOptimization(
        'old-running',
        OptimizationStatus.RUNNING,
        '2026-04-20T10:00:00.000Z',
      ),
      createOptimization(
        'new-completed',
        OptimizationStatus.COMPLETED,
        '2026-04-21T10:00:00.000Z',
      ),
      createOptimization(
        'new-pending',
        OptimizationStatus.PENDING,
        '2026-04-22T10:00:00.000Z',
      ),
    ]);

    expect(selected?.id).toBe('new-pending');
  });

  it('does not reselect a stale active optimization once it has been observed as terminal', () => {
    const selected = selectReplacementActiveOptimization(
      [
        createOptimization(
          'stale-running',
          OptimizationStatus.RUNNING,
          '2026-04-22T10:00:00.000Z',
        ),
      ],
      null,
      new Set(['stale-running']),
    );

    expect(selected).toBeUndefined();
  });

  it('skips a stale terminal-guarded optimization and selects the next newest active one', () => {
    const selected = selectReplacementActiveOptimization(
      [
        createOptimization(
          'stale-running',
          OptimizationStatus.RUNNING,
          '2026-04-23T10:00:00.000Z',
        ),
        createOptimization(
          'valid-running',
          OptimizationStatus.RUNNING,
          '2026-04-22T10:00:00.000Z',
        ),
        createOptimization(
          'completed',
          OptimizationStatus.COMPLETED,
          '2026-04-21T10:00:00.000Z',
        ),
      ],
      null,
      new Set(['stale-running']),
    );

    expect(selected?.id).toBe('valid-running');
  });

  it('returns no replacement when the list has no active optimizations', () => {
    const selected = selectReplacementActiveOptimization(
      [
        createOptimization(
          'completed',
          OptimizationStatus.COMPLETED,
          '2026-04-22T10:00:00.000Z',
        ),
        createOptimization(
          'failed',
          OptimizationStatus.FAILED,
          '2026-04-21T10:00:00.000Z',
        ),
      ],
      null,
      new Set<string>(),
    );

    expect(selected).toBeUndefined();
  });

  it('recognizes terminal statuses used by the active optimization guard', () => {
    expect(isOptimizationTerminal(OptimizationStatus.COMPLETED)).toBe(true);
    expect(isOptimizationTerminal(OptimizationStatus.FAILED)).toBe(true);
    expect(isOptimizationTerminal(OptimizationStatus.CANCELLED)).toBe(true);
    expect(isOptimizationTerminal(OptimizationStatus.RUNNING)).toBe(false);
    expect(isOptimizationTerminal('IDLE')).toBe(false);
  });

  it('transforms API results into optimization list items with progress fallback', () => {
    const [item] = transformToOptimizationListItems([
      {
        ...createOptimization(
          'opt-1',
          OptimizationStatus.RUNNING,
          '2026-04-20T10:00:00.000Z',
        ),
        finalCost: 120,
        failureCode: 'INITIAL_SOLUTION_INFEASIBLE',
        unplacedCount: 2,
        iteration: 25,
        maxIterations: 100,
      } as OptimizationResult,
    ]);

    expect(item).toMatchObject({
      id: 'opt-1',
      name: 'Optimization opt-1',
      progress: 25,
      bestCost: 120,
      failureCode: 'INITIAL_SOLUTION_INFEASIBLE',
      unplacedCount: 2,
    });
  });

  it('keeps the optimization page on the new Settings + Start Optimization flow', () => {
    expect(optimizationPageSource).toContain(
      'Starting ${presetLabel} optimization...',
    );
    expect(optimizationDialogSource).toContain('Start Optimization');
    expect(optimizationDialogSource).toContain('Settings');
    expect(optimizationDialogSource).toContain('Ask before start optimization');
    expect(optimizationDialogSource).toContain('Don&apos;t ask again');
    expect(optimizationDialogSource).toContain(
      'generalSettings.askOptimizationPresetBeforeStart',
    );
    expect(optimizationDialogSource).toContain(
      'onStartOptimization(generalSettings.defaultOptimizationPreset)',
    );
    expect(optimizationDialogSource).toContain('Advanced settings');
    expect(optimizationDialogSource).toContain('Reset to preset defaults');
  });

  it('removes the raw SA tuning copy from the end-user start flow', () => {
    expect(optimizationDialogSource).not.toContain(
      'SA + Tabu Search Configuration',
    );
    expect(optimizationDialogSource).not.toContain('Core SA Parameters');
    expect(optimizationDialogSource).not.toContain('Quick Setup');
  });

  it('toggles targeted operators without mutating the original list', () => {
    const original = ['Fix Room Conflict'];
    const added = toggleTargetedOperatorName(
      original,
      'Fix Lecturer Conflict',
      true,
    );
    const removed = toggleTargetedOperatorName(
      added,
      'Fix Room Conflict',
      false,
    );

    expect(original).toEqual(['Fix Room Conflict']);
    expect(added).toEqual(['Fix Room Conflict', 'Fix Lecturer Conflict']);
    expect(removed).toEqual(['Fix Lecturer Conflict']);
  });

  it('applies global advanced overrides on top of a preset baseline', () => {
    const config = applyOptimizationAdvancedOverrides(
      'FAST' satisfies OptimizationPreset,
      {
        maxIterations: 77_000,
        tabuSearchEnabled: true,
        logInterval: 1234,
      },
    );

    expect(buildOptimizationParamsPayload(config)).toMatchObject({
      maxIterations: 77_000,
      tabuSearchEnabled: true,
      logInterval: 1234,
    });
  });

  it('resolves Tabu labels from effective preset config with advanced overrides', () => {
    expect(
      applyOptimizationAdvancedOverrides('FAST' satisfies OptimizationPreset, {
        tabuSearchEnabled: true,
      }).tabuSearchEnabled,
    ).toBe(true);

    expect(
      applyOptimizationAdvancedOverrides(
        'MEDIUM' satisfies OptimizationPreset,
        {
          tabuSearchEnabled: false,
        },
      ).tabuSearchEnabled,
    ).toBe(false);
  });

  it('builds sparse overrides relative to the selected preset baseline', () => {
    const config = applyOptimizationAdvancedOverrides(
      'MEDIUM' satisfies OptimizationPreset,
      {
        maxIterations: 88_000,
        logInterval: 9000,
      },
    );

    expect(buildSparseOptimizationOverrides(config, 'MEDIUM')).toEqual({
      maxIterations: 88_000,
      logInterval: 9000,
    });
  });

  it('exposes updated medium and slow preset baselines to the settings UI', () => {
    expect(
      buildOptimizationParamsPayload(getPresetConfig('FAST')),
    ).toMatchObject({
      tabuSearchEnabled: true,
    });

    expect(
      buildOptimizationParamsPayload(getPresetConfig('MEDIUM')),
    ).toMatchObject({
      maxIterations: 60_000,
      reheatingThreshold: 50_000_000,
      reheatingFactor: 2,
      maxReheats: 20,
      tabuSearchEnabled: true,
      tabuTenure: 5_000,
      maxTabuListSize: 10_000,
      aspirationEnabled: true,
      logInterval: 1_000,
    });

    expect(
      buildOptimizationParamsPayload(getPresetConfig('SLOW')),
    ).toMatchObject({
      maxIterations: 100_000,
      reheatingThreshold: 500,
      reheatingFactor: 2,
      maxReheats: 20,
      tabuSearchEnabled: true,
      tabuTenure: 5_000,
      maxTabuListSize: 10_000,
      aspirationEnabled: true,
      logInterval: 2_000,
    });
  });

  it('shows read-only Tabu strategy labels in the preset picker', () => {
    expect(optimizationDialogSource).toContain('Tanpa Tabu');
    expect(optimizationDialogSource).toContain('Tabu aktif');
    expect(optimizationDialogSource).toContain(
      'applyOptimizationAdvancedOverrides(',
    );
    expect(optimizationDialogSource).toContain('option.value');
    expect(optimizationDialogSource).toContain('activeOverrides');
  });
});
