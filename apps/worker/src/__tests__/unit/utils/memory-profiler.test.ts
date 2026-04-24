import { describe, expect, test } from 'bun:test';
import {
  MemoryProfiler,
  type MemorySnapshot,
} from '../../../utils/performance/memory-profiler.js';

function createSnapshots(heapUsedValues: number[]): MemorySnapshot[] {
  const baseTimestamp = 1_700_000_000_000;
  return heapUsedValues.map((heapUsed, index) => ({
    timestamp: baseTimestamp + index * 1000,
    heapUsed,
    heapTotal: heapUsed + 10 * 1024 * 1024,
    external: 0,
    arrayBuffers: 0,
    rss: heapUsed + 50 * 1024 * 1024,
  }));
}

function createProfiler(heapUsedValues: number[], options = {}) {
  const snapshots = createSnapshots(heapUsedValues);
  let index = 0;

  return new MemoryProfiler({
    ...options,
    snapshotProvider: () => snapshots[Math.min(index++, snapshots.length - 1)]!,
  });
}

function collectStats(profiler: MemoryProfiler, sampleCount: number) {
  let stats = profiler.getStats();
  for (let i = 1; i < sampleCount; i++) {
    stats = profiler.getStats();
  }
  return stats;
}

describe('MemoryProfiler trend classification', () => {
  test('does not warn with insufficient samples', () => {
    const profiler = createProfiler([
      50 * 1024 * 1024,
      52 * 1024 * 1024,
      54 * 1024 * 1024,
    ], { minSnapshotsForWarning: 8 });

    const stats = collectStats(profiler, 3);

    expect(stats.trend.severity).toBe('ok');
    expect(stats.trend.reason).toBe('insufficient samples');
    expect(stats.leakWarning).toBe(false);
  });

  test('does not mark mild heap growth as suspect', () => {
    const start = 50 * 1024 * 1024;
    const mildGrowth = 38 * 1024;
    const profiler = createProfiler(
      Array.from({ length: 8 }, (_, index) => start + index * mildGrowth),
    );

    const stats = collectStats(profiler, 8);
    const formatted = profiler.getFormattedStats();

    expect(stats.trend.severity).not.toBe('suspect');
    expect(stats.leakWarning).toBe(false);
    expect(formatted).not.toContain('Memory leak warning');
  });

  test('marks sustained high full and recent heap growth as suspect', () => {
    const start = 50 * 1024 * 1024;
    const highGrowth = 300 * 1024;
    const profiler = createProfiler(
      Array.from({ length: 8 }, (_, index) => start + index * highGrowth),
    );

    const stats = collectStats(profiler, 8);

    expect(stats.trend.severity).toBe('suspect');
    expect(stats.leakWarning).toBe(true);
  });

  test('does not mark warm-up growth followed by plateau as suspect', () => {
    const profiler = createProfiler([
      50 * 1024 * 1024,
      53 * 1024 * 1024,
      56 * 1024 * 1024,
      58 * 1024 * 1024,
      58 * 1024 * 1024,
      58 * 1024 * 1024,
      58 * 1024 * 1024,
      58 * 1024 * 1024,
      58 * 1024 * 1024,
    ]);

    const stats = collectStats(profiler, 9);

    expect(stats.trend.severity).not.toBe('suspect');
    expect(stats.leakWarning).toBe(false);
  });

  test('formats negative growth after GC without NaN', () => {
    const profiler = createProfiler([
      100 * 1024 * 1024,
      90 * 1024 * 1024,
      80 * 1024 * 1024,
      70 * 1024 * 1024,
      60 * 1024 * 1024,
      58 * 1024 * 1024,
      56 * 1024 * 1024,
      54 * 1024 * 1024,
    ]);

    collectStats(profiler, 8);
    const formatted = profiler.getFormattedStats();

    expect(formatted).toContain('Growth: -');
    expect(formatted).toContain('Recent Growth: -');
    expect(formatted).not.toContain('NaN');
    expect(formatted).not.toContain('undefined');
  });
});
