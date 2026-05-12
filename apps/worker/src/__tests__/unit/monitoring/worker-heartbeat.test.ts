import { describe, expect, test } from 'bun:test';
import {
  sendWorkerHeartbeat,
  startWorkerHeartbeat,
} from '../../../monitoring/worker-heartbeat';

describe('worker heartbeat', () => {
  test('reports successful delivery when push endpoint responds with ok', async () => {
    const delivered = await sendWorkerHeartbeat(
      'https://example.test/push',
      async () => new Response(null, { status: 200 }),
    );

    expect(delivered).toBe(true);
  });

  test('reports failed delivery when push endpoint rejects the request', async () => {
    const delivered = await sendWorkerHeartbeat(
      'https://example.test/push',
      async () => {
        throw new Error('network down');
      },
    );

    expect(delivered).toBe(false);
  });

  test('stays inert when no heartbeat URL is configured', () => {
    const stop = startWorkerHeartbeat({ url: undefined });

    expect(stop()).toBeUndefined();
  });
});
