import { Redis } from "ioredis";
import type { BetterAuthOptions } from "better-auth";

type SecondaryStorage = NonNullable<BetterAuthOptions["secondaryStorage"]>;

/** Prefix riêng cho better-auth để không đụng key cache của backend ("ecom:session:", "ecom:product:"...) */
const KEY_PREFIX = `${process.env.REDIS_KEY_PREFIX || "ecom:"}auth:`;

const globalForRedis = globalThis as unknown as {
  authRedis?: Redis | null;
};

function createClient(): Redis | null {
  if (process.env.REDIS_ENABLED === "false") return null;

  const url = process.env.REDIS_URL?.trim();
  const host = process.env.REDIS_HOST?.trim();
  // Không cấu hình Redis thì better-auth chạy như cũ (chỉ dùng Postgres)
  if (!url && !host) return null;

  const options = {
    keyPrefix: KEY_PREFIX,
    password: process.env.REDIS_PASSWORD || undefined,
    db: parseInt(process.env.REDIS_DB || "0", 10),
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 5000,
    retryStrategy: (times: number) => Math.min(times * 500, 10_000),
  };

  const client = url
    ? new Redis(url, options)
    : new Redis({
        ...options,
        host,
        port: parseInt(process.env.REDIS_PORT || "6379", 10),
      });

  let healthy = true;
  client.on("ready", () => {
    healthy = true;
  });
  client.on("error", (err: Error) => {
    if (healthy) {
      healthy = false;
      console.error("[auth] Redis error:", err.message);
    }
  });

  return client;
}

// Giữ 1 kết nối duy nhất kể cả khi Next.js hot-reload ở môi trường dev
function getClient(): Redis | null {
  if (globalForRedis.authRedis === undefined) {
    globalForRedis.authRedis = createClient();
  }
  return globalForRedis.authRedis;
}

/**
 * Secondary storage cho better-auth: lưu session (kể cả session khách/anonymous)
 * và dữ liệu rate-limit vào Redis.
 *
 * Dùng chung với `session.storeSessionInDatabase: true` nên Postgres vẫn là nguồn chính:
 * - get lỗi  → trả null, better-auth tự đọc lại từ Postgres
 * - set lỗi  → bỏ qua, session vẫn nằm trong Postgres
 * - delete lỗi → ném lỗi ra ngoài, để đăng xuất KHÔNG âm thầm "thành công"
 *   trong khi session cũ vẫn còn sống trong Redis
 */
export function createRedisSecondaryStorage(): SecondaryStorage | undefined {
  const client = getClient();
  if (!client) return undefined;

  return {
    get: async (key) => {
      if (client.status !== "ready") return null;
      try {
        return await client.get(key);
      } catch (err) {
        console.warn("[auth] Redis get failed:", (err as Error).message);
        return null;
      }
    },
    set: async (key, value, ttl) => {
      if (client.status !== "ready") return;
      try {
        if (ttl && ttl > 0) {
          await client.set(key, value, "EX", Math.floor(ttl));
        } else {
          await client.set(key, value);
        }
      } catch (err) {
        console.warn("[auth] Redis set failed:", (err as Error).message);
      }
    },
    delete: async (key) => {
      await client.del(key);
    },
  };
}
