import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { RedisThrottlerStorage } from 'src/app/cache/redis-throttler.storage';

import { THROTTLER_CONFIG } from './throttler.config';

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService, RedisThrottlerStorage],

      useFactory: (config: ConfigService, storage: RedisThrottlerStorage) => {
        const cfg = config.getOrThrow<{
          ttl: number;
          limit: number;
        }>(THROTTLER_CONFIG);

        return {
          storage,
          throttlers: [
            {
              name: 'default',
              ttl: cfg.ttl,
              limit: cfg.limit,
            },
          ],
        };
      },
    }),
  ],

  exports: [ThrottlerModule],
})
export class AppThrottlerModule {}
