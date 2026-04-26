import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const source = readFileSync('src/queue/job-processor.ts', 'utf8');

describe('optimization worker resource lifecycle contract', () => {
  test('centralizes cleanup and clears worker caches', () => {
    expect(source).toContain('async function cleanupWorkerResources');
    expect(source).toContain('clearAllCaches();');
    expect(source).toContain('clearPreferredTimeCache();');
    expect(source).toContain('performanceCollector.destroy();');
  });

  test('does not use an unresolved promise to stop cancellation', () => {
    expect(source).not.toContain('await new Promise(() => {})');
  });

  test('uses timetable-sa cooperative cancellation instead of Promise.race', () => {
    expect(source).not.toContain('Promise.race');
    expect(source).not.toContain('cancelledPromise');
    expect(source).not.toContain('OptimizationCancelledError');
    expect(source).toContain('cancelSignal: abortController.signal');
    expect(source).toContain('error instanceof SolveCancelledError');
    expect(source).toContain('return { success: false, cancelled: true, optimizationId }');
  });

  test('batch writer destruction is centralized in cleanup', () => {
    const destroyCalls = source.match(/batchWriter\.destroy\(\)/g) ?? [];
    expect(destroyCalls).toHaveLength(1);
  });

  test('logs solver stop reason separately from worker lock timing', () => {
    expect(source).toContain('const stopReason =');
    expect(source).toContain('max-iterations-reached');
    expect(source).toContain('min-temperature-reached');
    expect(source).toContain('Final temperature:');
    expect(source).toContain('Stop reason:');
  });
});
