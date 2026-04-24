import { describe, expect, test } from 'bun:test';
import {
  BatchWriter,
  type IterationData,
} from '../../../utils/performance/batch-writer.js';

function createIteration(iteration: number): IterationData {
  return {
    optimizationId: 'opt-1',
    iteration,
    cost: 100 - iteration,
    temperature: 10,
    hardViolations: 0,
    softViolations: 0,
    tabuHits: 0,
  };
}

describe('BatchWriter', () => {
  test('flush clears buffer and writes data', async () => {
    const flushed: IterationData[][] = [];
    const writer = new BatchWriter({
      batchSize: 10,
      flushIntervalMs: 60_000,
      onFlush: async (data) => {
        flushed.push(data);
      },
    });

    writer.add(createIteration(1));
    writer.add(createIteration(2));

    await writer.flush();

    expect(flushed).toHaveLength(1);
    expect(flushed[0]).toHaveLength(2);
    expect(writer.getStats().bufferSize).toBe(0);

    await writer.destroy();
  });

  test('failed flush requeues data', async () => {
    let shouldFail = true;
    const writer = new BatchWriter({
      batchSize: 10,
      flushIntervalMs: 60_000,
      onFlush: async () => {
        if (shouldFail) {
          throw new Error('db unavailable');
        }
      },
    });

    writer.add(createIteration(1));

    await expect(writer.flush()).rejects.toThrow('db unavailable');
    expect(writer.getStats().bufferSize).toBe(1);
    expect(writer.getStats().errors).toBe(1);

    shouldFail = false;
    await writer.destroy();
  });

  test('buffer cannot grow beyond maxBufferSize', async () => {
    const writer = new BatchWriter({
      batchSize: 10,
      flushIntervalMs: 60_000,
      maxBufferSize: 2,
    });

    writer.add(createIteration(1));
    writer.add(createIteration(2));

    expect(() => writer.add(createIteration(3))).toThrow(
      'BatchWriter buffer exceeded maxBufferSize',
    );
    expect(writer.getStats().bufferSize).toBe(2);

    await writer.destroy();
  });

  test('destroy clears timer and final flushes', async () => {
    const flushed: IterationData[][] = [];
    const writer = new BatchWriter({
      batchSize: 10,
      flushIntervalMs: 60_000,
      onFlush: async (data) => {
        flushed.push(data);
      },
    });

    writer.add(createIteration(1));

    await writer.destroy();

    expect(flushed).toHaveLength(1);
    expect(flushed[0]).toHaveLength(1);
    expect(writer.getStats().bufferSize).toBe(0);
    expect(writer.getStats().isDestroyed).toBe(true);
  });
});
