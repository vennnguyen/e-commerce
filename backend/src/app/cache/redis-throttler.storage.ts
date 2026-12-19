import { Injectable, OnApplicationShutdown } from '@nestjs/common';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import { PinoLogger } from 'nestjs-pino';
import { RedisService } from './redis.service';

type ThrottlerRecord = Awaited<ReturnType<ThrottlerStorage['increment']>>;

/**
 * Counts a hit and blocks the key once it passes the limit, in one atomic step.
 * KEYS: hits, block. ARGV: ttl ms, limit, block ms.
 * Returns hits, window ms left, blocked (0/1), block ms left.
 */
const INCREMENT = `
local blocked = redis.call('PTTL', KEYS[2])
if blocked > 0 then
  return {tonumber(ARGV[2]) + 1, blocked, 1, blocked}
end
local hits = redis.call('INCR', KEYS[1])
if hits == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local left = redis.call('PTTL', KEYS[1])
if hits > tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], 1, 'PX', ARGV[3])
  redis.call('DEL', KEYS[1])
  return {hits, left, 1, tonumber(ARGV[3])}
end
return {hits, left, 0, 0}
`;

const seconds = (ms: number) => Math.ceil(ms / 1000);

/**
 * Rate-limit counters shared by every backend instance. Without Redis each
 * instance counts in its own memory, so requests stay limited either way.
 */
@Injectable()
export class RedisThrottlerStorage
  implements ThrottlerStorage, OnApplicationShutdown
{
  private readonly memory = new ThrottlerStorageService();

  constructor(
    private readonly redis: RedisService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(RedisThrottlerStorage.name);
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerRecord> {
    const client = this.redis.ready;
    if (client) {
      try {
        const base = `throttle:${throttlerName}:${key}`;
        const [totalHits, left, blocked, blockLeft] = (await client.eval(
          INCREMENT,
          2,
          `${base}:hits`,
          `${base}:block`,
          ttl,
          limit,
          Math.max(blockDuration, 1),
        )) as number[];
        return {
          totalHits,
          timeToExpire: seconds(left),
          isBlocked: blocked === 1,
          timeToBlockExpire: seconds(blockLeft),
        };
      } catch (error) {
        this.logger.warn({
          msg: 'throttler.redis_failed',
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }
    return this.memory.increment(key, ttl, limit, blockDuration, throttlerName);
  }

  onApplicationShutdown() {
    this.memory.onApplicationShutdown();
  }
}
