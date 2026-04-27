const mockQueueEventsConstructor = jest.fn();

jest.mock('bullmq', () => ({
  QueueEvents: mockQueueEventsConstructor,
}));

import { createOptimizationQueueEvents } from './optimization-gateway-queue-events.helper';

describe('optimization gateway queue events helper', () => {
  beforeEach(() => {
    mockQueueEventsConstructor.mockClear();
    mockQueueEventsConstructor.mockImplementation(
      function QueueEventsMock(this: unknown) {
        return this;
      },
    );
    delete process.env.REDIS_HOST;
    delete process.env.REDIS_PORT;
  });

  it('uses REDIS_HOST and REDIS_PORT fallbacks', () => {
    createOptimizationQueueEvents();

    expect(mockQueueEventsConstructor).toHaveBeenCalledWith('optimization', {
      connection: { host: 'localhost', port: 6379 },
    });
  });

  it('returns a QueueEvents instance', () => {
    const instance = { on: jest.fn() };
    mockQueueEventsConstructor.mockReturnValue(instance);

    expect(createOptimizationQueueEvents()).toBe(instance);
  });
});
