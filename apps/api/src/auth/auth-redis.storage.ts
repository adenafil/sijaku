import Redis from 'ioredis';

let redis: Redis | null = null;

function getRedis() {
  if (!redis) {
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: Number.parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
    });
  }
  return redis;
}

const keyFor = (key: string) => `better-auth:${key}`;

export const authRedisStorage = {
  async get(key: string) {
    return getRedis().get(keyFor(key));
  },
  async set(key: string, value: string, ttl?: number) {
    if (ttl && ttl > 0) {
      await getRedis().set(keyFor(key), value, 'EX', ttl);
      return;
    }
    await getRedis().set(keyFor(key), value);
  },
  async delete(key: string) {
    await getRedis().del(keyFor(key));
  },
  async increment(key: string, ttl: number) {
    const result = await getRedis().eval(
      `
        local count = redis.call('INCR', KEYS[1])
        if count == 1 then
          redis.call('EXPIRE', KEYS[1], ARGV[1])
        end
        return count
      `,
      1,
      keyFor(key),
      ttl,
    );
    return Number(result);
  },
};
