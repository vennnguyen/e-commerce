import { z } from 'zod';
export const envSchema = z.looseObject({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  CLIENT_URL: z.string().min(1),
  CORS_OTHER_URL: z.string().optional(),

  PORT: z.coerce.number().default(8080),
  DB_HOST: z.string().min(1).trim(),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_USERNAME: z.string().min(1).trim(),
  DB_PASSWORD: z.string().min(1).default('password'),
  DB_NAME: z.string().min(1).trim(),
  DB_POOL_MAX: z.coerce.number().default(10),
  DB_POOL_MIN: z.coerce.number().default(2),
  DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().default(5000),
  DB_POOL_IDLE_TIMEOUT_MS: z.coerce.number().default(30000),

  //Internal secret
  INTERNAL_API_SECRET: z.string().min(1).trim(),

  //throttler
  THROTTLER_TTL_MS: z.coerce.number().default(1000),
  THROTTLER_LIMIT: z.coerce.number().default(60),

  //Email (SMTP)
  SMTP_USER: z.email(),
  SMTP_PASS: z.string().min(1),
  SMTP_FROM: z.email(),

  //BetterAuth

  BETTER_AUTH_SECRET: z.string().min(1),

  //Redis (cache + session) – tất cả đều optional, thiếu thì dùng mặc định
  REDIS_ENABLED: z.enum(['true', 'false']).optional(),
  REDIS_URL: z.string().trim().optional(),
  REDIS_HOST: z.string().trim().optional(),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.coerce.number().int().min(0).optional(),
  REDIS_KEY_PREFIX: z.string().optional(),
  CACHE_DEFAULT_TTL_SECONDS: z.coerce.number().int().min(1).optional(),
});

export type Env = z.infer<typeof envSchema>;
export function validateEnv(env: Record<string, unknown>): Env {
  const parsedEnv = envSchema.safeParse(env);
  if (!parsedEnv.success) {
    throw new Error(
      `Environment validation failed: ${parsedEnv.error.message}`,
    );
  }
  return parsedEnv.data;
}
