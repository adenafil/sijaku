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

  it('broadcastCompletion treats cancelled worker return value as cancellation', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const serverEmit = jest.fn();
    const gateway = new OptimizationGateway({} as any);

    (gateway as any).server = { to, emit: serverEmit };
    (gateway as any).lastBroadcastTime = new Map([['job-1', Date.now()]]);

    (gateway as any).broadcastCompletion('job-1', {
      success: false,
      cancelled: true,
      optimizationId: 'job-1',
    });

    expect(to).toHaveBeenCalledWith('optimization:job-1');
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(
      'optimization-status-changed',
      expect.objectContaining({
        optimizationId: 'job-1',
        status: 'CANCELLED',
      }),
    );
    expect(emit).not.toHaveBeenCalledWith(
      'optimization-completed',
      expect.anything(),
    );
    expect(serverEmit).toHaveBeenCalledWith('optimizations-list-updated');
    expect((gateway as any).lastBroadcastTime.has('job-1')).toBe(false);
  });

  it('broadcastProgress stops cancelled payloads before emitting progress', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const serverEmit = jest.fn();
    const gateway = new OptimizationGateway({} as any);

    (gateway as any).server = { to, emit: serverEmit };

    (gateway as any).broadcastProgress('job-1', {
      status: 'CANCELLED',
      iteration: 100,
      progress: 50,
    });

    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledWith(
      'optimization-status-changed',
      expect.objectContaining({
        optimizationId: 'job-1',
        status: 'CANCELLED',
      }),
    );
    expect(emit).not.toHaveBeenCalledWith(
      'optimization-progress',
      expect.anything(),
    );
    expect(serverEmit).toHaveBeenCalledWith('optimizations-list-updated');
  });
});
