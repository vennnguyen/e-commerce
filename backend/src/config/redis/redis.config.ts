import { registerAs } from '@nestjs/config';

export const REDIS_CONFIG = 'redis';

export interface RedisConfig {
  enabled: boolean;
  url?: string;
  host: string;
  port: number;
  password?: string;
  db: number;
  keyPrefix: string;
  defaultTtlSeconds: number;
}

export default registerAs(
  REDIS_CONFIG,
  (): RedisConfig => ({
    // REDIS_ENABLED=false để tắt hẳn Redis (app vẫn chạy, chỉ là không có cache)
    enabled: process.env.REDIS_ENABLED !== 'false',
    url: process.env.REDIS_URL?.trim() || undefined,
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || '0', 10),
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'ecom:',
    defaultTtlSeconds: parseInt(
      process.env.CACHE_DEFAULT_TTL_SECONDS || '300',
      10,
    ),
  }),
);
