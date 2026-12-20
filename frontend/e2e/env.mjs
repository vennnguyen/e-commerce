// Everything the browser tests run with. payOS, Supabase, Redis and
// Elasticsearch are empty and the mailbox is fake, so that the values of
// .env.dev are never used: no payment, upload or email can leave a test run.
const DB_NAME = "ecommerce_e2e";

/** Dropped and created again on every run, so never point it at real data. */
export const database = {
  host: process.env.E2E_DB_HOST || "localhost",
  port: Number(process.env.E2E_DB_PORT || 5433),
  user: process.env.E2E_DB_USER || "postgres",
  password: process.env.E2E_DB_PASSWORD || "postgres",
  database: DB_NAME,
};

export const BACKEND_URL = "http://localhost:8090";
export const FRONTEND_URL = "http://localhost:3090";

const shared = {
  NODE_ENV: "production",
  DB_HOST: database.host,
  DB_PORT: String(database.port),
  DB_USERNAME: database.user,
  DB_PASSWORD: database.password,
  DB_NAME,
  DB_SSL: "",
  BETTER_AUTH_SECRET: "e2e-only-value-for-signing-test-sessions",
  INTERNAL_API_SECRET: "e2e-only-value-between-the-two-servers",
};

export const backendEnv = {
  ...shared,
  PORT: "8090",
  CLIENT_URL: FRONTEND_URL,
  THROTTLER_LIMIT: "10000",
  SMTP_USER: "nobody@example.com",
  SMTP_PASS: "unused",
  SMTP_FROM: "nobody@example.com",
  REDIS_URL: "",
  REDIS_HOST: "",
  ELASTICSEARCH_NODE: "",
  PAYOS_CLIENT_ID: "",
  PAYOS_API_KEY: "",
  PAYOS_CHECKSUM_KEY: "",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  SUPABASE_BUCKET_NAME: "",
  SHIPPING_FLAT_FEE: "30000",
  SHIPPING_FREE_THRESHOLD: "500000",
};

export const frontendEnv = {
  ...shared,
  NEXT_PUBLIC_API_URL: BACKEND_URL,
  NEXT_PUBLIC_APP_URL: FRONTEND_URL,
  BETTER_AUTH_URL: FRONTEND_URL,
  // Empty: emails go through the backend, whose mailbox is fake.
  SMTP_USER: "",
  SMTP_PASS: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
