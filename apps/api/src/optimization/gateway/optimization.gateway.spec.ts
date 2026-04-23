jest.mock('bullmq', () => ({
  QueueEvents: jest.fn().mockImplementation(() => ({
    on: jest.fn(),
  })),
}));

jest.mock('../../auth/auth', () => ({
  auth: {
    api: {
      getSession: jest.fn(),
    },
  },
}));

import { OptimizationGateway } from './optimization.gateway';

describe('OptimizationGateway', () => {
  it('broadcastCompletion includes additive terminal iteration metadata', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const gateway = new OptimizationGateway({} as any);

    (gateway as any).server = { to, emit: jest.fn() };
    (gateway as any).lastBroadcastTime = new Map([['job-1', Date.now()]]);

    (gateway as any).broadcastCompletion('job-1', {
      fitness: 123,
      iterations: 19227,
      maxIterations: 20000,
      executionTime: 45000,
    });

    expect(to).toHaveBeenCalledWith('optimization:job-1');
    expect(emit).toHaveBeenNthCalledWith(
      1,
      'optimization-completed',
      expect.objectContaining({
        optimizationId: 'job-1',
        finalCost: 123,
        totalIterations: 19227,
        configuredMaxIterations: 20000,
        completedEarly: true,
        duration: 45000,
      }),
    );
    expect(emit).toHaveBeenNthCalledWith(
      2,
      'optimization-status-changed',
      expect.objectContaining({
        optimizationId: 'job-1',
        status: 'COMPLETED',
      }),
    );
  });
});
