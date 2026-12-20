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
  DB_SSL: z.enum(['true', 'false', '']).optional(),
  DB_POOL_MAX: z.coerce.number().default(10),
  DB_POOL_MIN: z.coerce.number().default(2),
  DB_POOL_CONNECTION_TIMEOUT_MS: z.coerce.number().default(5000),
  DB_POOL_IDLE_TIMEOUT_MS: z.coerce.number().default(30000),

  //Internal secret
  INTERNAL_API_SECRET: z.string().min(1).trim(),

  //throttler
  THROTTLER_TTL_MS: z.coerce.number().default(1000),
  THROTTLER_LIMIT: z.coerce.number().default(60),

  //Redis (optional): shared catalog cache and rate-limit counters. Without it
  //the app reads Postgres directly and counts requests in memory.
  REDIS_URL: z.url().optional().or(z.literal('')),
  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z
    .literal('')
    .or(z.coerce.number().int().min(1).max(65535))
    .optional(),
  REDIS_PASSWORD: z.string().optional(),
  CACHE_TTL_SECONDS: z.coerce.number().int().min(1).default(300),

  //Elasticsearch (optional): product search. Without it Postgres searches.
  ELASTICSEARCH_NODE: z.url().optional().or(z.literal('')),
  ELASTICSEARCH_USERNAME: z.string().optional(),
  ELASTICSEARCH_PASSWORD: z.string().optional(),

  //Email (SMTP)
  SMTP_USER: z.email(),
  SMTP_PASS: z.string().min(1),
  SMTP_FROM: z.email(),

  //BetterAuth

  BETTER_AUTH_SECRET: z.string().min(1),

  //Supabase Storage (product images). Optional: without it the app still
  //starts and only the upload endpoints answer 503.
  SUPABASE_URL: z.url().optional().or(z.literal('')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_BUCKET_NAME: z.string().optional(),
  SUPABASE_STORAGE_PUBLIC_URL: z.url().optional().or(z.literal('')),

  //Orders and shipping
  SHIPPING_FLAT_FEE: z.coerce.number().min(0).default(30000),
  SHIPPING_FREE_THRESHOLD: z.coerce.number().min(0).default(500000),
  ORDER_PAYMENT_TIMEOUT_MINUTES: z.coerce.number().int().min(5).default(30),

  // payOS (optional: bank transfer answers 503 without the keys)
  PAYOS_CLIENT_ID: z.string().optional(),
  PAYOS_API_KEY: z.string().optional(),
  PAYOS_CHECKSUM_KEY: z.string().optional(),
  PAYOS_RETURN_URL: z.url().optional().or(z.literal('')),
  PAYOS_CANCEL_URL: z.url().optional().or(z.literal('')),
  PAYOS_BASE_URL: z.url().optional().or(z.literal('')),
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
