import appConfig from './app/app.config';
import databaseConfig from './database/database.config';
import throttlerConfig from './throttler/throttler.config';
import storageConfig from './storage/storage.config';
import redisConfig from './redis/redis.config';

export const allConfig = [
  appConfig,
  throttlerConfig,
  databaseConfig,
  storageConfig,
  redisConfig,
];
