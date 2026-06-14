import Redis, { type RedisOptions } from 'ioredis';

/**
 * Shared Redis connection options for BullMQ and side-channel progress state.
 */
export function getRedisConnectionOptions(): RedisOptions {
  return {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    disableClientInfo: true,
    maxRetriesPerRequest: null,
  };
}

export function createRedisClient(label: string): Redis {
  const client = new Redis(getRedisConnectionOptions());

  client.on('error', (error) => {
    console.error(`[Redis:${label}]`, error);
  });

  return client;
}
