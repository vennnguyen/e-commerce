import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { type RedisOptions } from 'ioredis';
import { PinoLogger } from 'nestjs-pino';
import { REDIS_CONFIG, RedisConfig } from 'src/config/redis/redis.config';

/**
 * Owns the Redis connection. Redis is an optimisation, never a dependency:
 * callers use `ready` and fall back when it is null, and commands fail fast
 * instead of queueing while the server is away.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: Redis | null;
  private outageLogged = false;

  constructor(config: ConfigService, private readonly logger: PinoLogger) {
    this.logger.setContext(RedisService.name);
    this.client = this.connect(config.getOrThrow<RedisConfig>(REDIS_CONFIG));
  }

  /** The client when it can take commands right now, else null. */
  get ready(): Redis | null {
    return this.client?.status === 'ready' ? this.client : null;
  }

  /** Runs on every (re)connect. */
  onReady(listener: () => void) {
    if (this.ready) listener();
    this.client?.on('ready', listener);
  }

  onModuleDestroy() {
    this.client?.disconnect();
  }

  private connect(config: RedisConfig): Redis | null {
    if (!config.url && !config.host) {
      this.logger.info({ msg: 'redis.not_configured' });
      return null;
    }
    const options: RedisOptions = {
      keyPrefix: config.keyPrefix,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 0,
      connectTimeout: 5000,
      commandTimeout: 500,
      retryStrategy: (attempt) => Math.min(attempt * 500, 10_000),
    };
    const client = config.url
      ? new Redis(config.url, options)
      : new Redis({
          ...options,
          host: config.host,
          port: config.port,
          password: config.password || undefined,
        });
    client.on('ready', () => {
      this.outageLogged = false;
      this.logger.info({ msg: 'redis.ready' });
    });
    // One line per outage: ioredis emits an error for every retry.
    client.on('error', (error: Error & { code?: string }) => {
      if (this.outageLogged) return;
      this.outageLogged = true;
      this.logger.warn({
        msg: 'redis.unavailable',
        reason: error.message || error.code,
      });
    });
    return client;
  }
}
