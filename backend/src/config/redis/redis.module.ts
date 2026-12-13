import {
  Global,
  Inject,
  Module,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';
import { PinoLogger } from 'nestjs-pino';
import { CacheService } from './cache.service';
import { REDIS_CONFIG, RedisConfig } from './redis.config';
import { REDIS_CLIENT } from './redis.constants';

function createRedisClient(
  config: ConfigService,
  logger: PinoLogger,
): Redis | null {
  const cfg = config.getOrThrow<RedisConfig>(REDIS_CONFIG);
  logger.setContext('Redis');

  if (!cfg.enabled) {
    logger.warn({ msg: 'redis.disabled' });
    return null;
  }

  const options = {
    db: cfg.db,
    password: cfg.password,
    // Không xếp hàng lệnh khi mất kết nối → lỗi ngay, CacheService fallback về DB
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
    retryStrategy: (times: number) => Math.min(times * 500, 10_000),
  };

  const client = cfg.url
    ? new Redis(cfg.url, options)
    : new Redis({ ...options, host: cfg.host, port: cfg.port });

  // Chỉ log 1 lần mỗi khi trạng thái đổi, tránh spam log lúc Redis đang reconnect
  let healthy = true;
  client.on('ready', () => {
    healthy = true;
    logger.info({ msg: 'redis.ready' });
  });
  client.on('error', (err: Error) => {
    if (healthy) {
      healthy = false;
      logger.error({ msg: 'redis.error', err: err.message });
    }
  });

  return client;
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService, PinoLogger],
      useFactory: createRedisClient,
    },
    CacheService,
  ],
  exports: [REDIS_CLIENT, CacheService],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(
    @Optional() @Inject(REDIS_CLIENT) private readonly redis: Redis | null,
  ) {}

  async onApplicationShutdown() {
    if (this.redis && this.redis.status !== 'end') {
      await this.redis.quit().catch(() => this.redis?.disconnect());
    }
  }
}
