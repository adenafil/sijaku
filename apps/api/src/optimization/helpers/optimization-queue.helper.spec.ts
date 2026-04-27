import {
  buildQueueStatus,
  mapActiveOptimizationJob,
} from './optimization-queue.helper';

describe('optimization queue helper', () => {
  it('sums queue counts into a total', () => {
    expect(
      buildQueueStatus({
        waiting: 1,
        active: 2,
        completed: 3,
        failed: 4,
        delayed: 5,
      }),
    ).toEqual({
      waiting: 1,
      active: 2,
      completed: 3,
      failed: 4,
      delayed: 5,
      total: 15,
    });
  });

  it('maps active job progress, state, and timestamp', async () => {
    await expect(
      mapActiveOptimizationJob({
        id: 'job-1',
        name: 'run-optimization',
        data: { optimizationId: 'opt-1' },
        progress: Promise.resolve(50),
        getState: jest.fn().mockResolvedValue('active'),
        timestamp: 123,
      } as any),
    ).resolves.toEqual({
      id: 'job-1',
      name: 'run-optimization',
      data: { optimizationId: 'opt-1' },
      progress: 50,
      state: 'active',
      timestamp: 123,
    });
  });
});
