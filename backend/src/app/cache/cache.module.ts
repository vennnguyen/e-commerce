import { Global, Module } from '@nestjs/common';
import { CacheService } from './cache.service';
import { RedisThrottlerStorage } from './redis-throttler.storage';
import { RedisService } from './redis.service';

/** Global: catalog, order and throttler code all share one connection. */
@Global()
@Module({
  providers: [RedisService, CacheService, RedisThrottlerStorage],
  exports: [CacheService, RedisThrottlerStorage],
})
export class CacheModule {}
