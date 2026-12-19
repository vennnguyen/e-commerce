import { registerAs } from '@nestjs/config';

export const REDIS_CONFIG = 'redis';

export interface RedisConfig {
  /** redis:// or rediss:// URL. Wins over host/port/password. */
  url: string;
  /** Empty together with `url` = Redis not configured. */
  host: string;
  port: number;
  password: string;
  /** Prepended to every key. Holds the database name, so backends on different databases can share one Redis. */
  keyPrefix: string;
  cacheTtlSeconds: number;
}

export default registerAs(
  REDIS_CONFIG,
  (): RedisConfig => ({
    url: process.env.REDIS_URL?.trim() ?? '',
    host: process.env.REDIS_HOST?.trim() ?? '',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD ?? '',
    keyPrefix: `ecommerce:${process.env.DB_NAME ?? ''}:`,
    cacheTtlSeconds: Number(process.env.CACHE_TTL_SECONDS || 300),
  }),
);
