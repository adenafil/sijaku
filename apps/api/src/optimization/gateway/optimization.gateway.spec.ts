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
import { QueueEvents } from 'bullmq';
import { Logger } from '@nestjs/common';
import { auth } from '../../auth/auth';

const MockedQueueEvents = QueueEvents as unknown as jest.Mock;
const mockGetSession = auth.api.getSession as unknown as jest.Mock;
const mockLoggerLog = jest.spyOn(Logger.prototype, 'log').mockImplementation();
const mockLoggerWarn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
const mockLoggerError = jest.spyOn(Logger.prototype, 'error').mockImplementation();
const mockLoggerDebug = jest.spyOn(Logger.prototype, 'debug').mockImplementation();

describe('OptimizationGateway', () => {
  let gateways: OptimizationGateway[];

  const createGateway = () => {
    const gateway = new OptimizationGateway({} as any);
    gateways.push(gateway);
    return gateway;
  };

  beforeEach(() => {
    gateways = [];
    MockedQueueEvents.mockClear();
    MockedQueueEvents.mockImplementation(() => ({
      on: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
    }));
    mockGetSession.mockReset();
    delete process.env.REDIS_HOST;
    delete process.env.REDIS_PORT;
  });

  afterEach(async () => {
    await Promise.all(gateways.map((gateway) => gateway.onModuleDestroy()));
  });

  afterAll(() => {
    mockLoggerLog.mockRestore();
    mockLoggerWarn.mockRestore();
    mockLoggerError.mockRestore();
    mockLoggerDebug.mockRestore();
  });

  it('initializes queue events with Redis defaults', () => {
    createGateway();

    expect(MockedQueueEvents).toHaveBeenCalledWith('optimization', {
      connection: { host: 'localhost', port: 6379 },
    });
  });

  it('stores authenticated socket users during connection', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'user-1', email: 'user@example.com', name: 'User' },
    });

    const client = {
      id: 'client-1',
      handshake: { headers: { cookie: 'better-auth.session=token' } },
      emit: jest.fn(),
    };
    const gateway = createGateway();

    await gateway.handleConnection(client as any);

    expect(mockGetSession).toHaveBeenCalledWith({
      headers: expect.any(Headers),
    });
    expect(client.emit).toHaveBeenCalledWith('connected', {
      clientId: 'client-1',
      authenticated: true,
      message: 'Connected to optimization gateway',
    });
    expect((gateway as any).authenticatedUsers.get('client-1')).toMatchObject({
      id: 'user-1',
      email: 'user@example.com',
      name: 'User',
    });
  });

  it('joins and leaves optimization rooms when subscribing', () => {
    const client = {
      id: 'client-1',
      join: jest.fn(),
      leave: jest.fn(),
      emit: jest.fn(),
    };
    const gateway = createGateway();

    gateway.handleSubscribe({ optimizationId: 'opt-1' }, client as any);
    expect(client.join).toHaveBeenCalledWith('optimization:opt-1');
    expect((gateway as any).clientSubscriptions.get('client-1')).toBe('opt-1');

    gateway.handleUnsubscribe({ optimizationId: 'opt-1' }, client as any);
    expect(client.leave).toHaveBeenCalledWith('optimization:opt-1');
    expect((gateway as any).clientSubscriptions.has('client-1')).toBe(false);
  });

  it('removes tracked client state on disconnect', () => {
    const gateway = createGateway();
    const client = { id: 'client-1' };

    (gateway as any).connectedClients.set('client-1', client);
    (gateway as any).clientSubscriptions.set('client-1', 'opt-1');
    (gateway as any).authenticatedUsers.set('client-1', { id: 'user-1' });

    gateway.handleDisconnect(client as any);

    expect((gateway as any).connectedClients.has('client-1')).toBe(false);
    expect((gateway as any).clientSubscriptions.has('client-1')).toBe(false);
    expect((gateway as any).authenticatedUsers.has('client-1')).toBe(false);
  });

  it('broadcastCompletion includes additive terminal iteration metadata', () => {
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    const gateway = createGateway();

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
    const gateway = createGateway();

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
    const gateway = createGateway();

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
