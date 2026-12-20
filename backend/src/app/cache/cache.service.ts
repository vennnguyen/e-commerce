import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { PinoLogger } from 'nestjs-pino';
import { REDIS_CONFIG, RedisConfig } from 'src/config/redis/redis.config';
import { RedisService } from './redis.service';

/** Categories, product lists and product details (they embed each other). */
export const CATALOG_CACHE = 'catalog';

const NAMESPACES = [CATALOG_CACHE] as const;
export type CacheNamespace = (typeof NAMESPACES)[number];

const versionKey = (namespace: CacheNamespace) => `cache:${namespace}:version`;

/**
 * Read-through JSON cache. Every key carries its namespace's version, and
 * invalidating replaces the version, so old entries are never read again and
 * simply expire. A reader that loaded from the database before a write stores
 * its result under the old version, so it cannot bring stale data back.
 */
@Injectable()
export class CacheService {
  private readonly ttlSeconds: number;
  /** Concurrent misses for one key share a single database read. */
  private readonly loading = new Map<string, Promise<unknown>>();
  private readonly listeners = new Map<CacheNamespace, Array<() => void>>();

  constructor(
    private readonly redis: RedisService,
    private readonly logger: PinoLogger,
    config: ConfigService,
  ) {
    this.logger.setContext(CacheService.name);
    this.ttlSeconds =
      config.getOrThrow<RedisConfig>(REDIS_CONFIG).cacheTtlSeconds;
    // Writes made while Redis was away (or by an older release) were not
    // invalidated, so start from an empty cache on every connect.
    this.redis.onReady(() => {
      for (const namespace of NAMESPACES) void this.invalidate(namespace);
    });
  }

  /**
   * The cached value, or `load()` stored for the TTL. Errors thrown by `load`
   * are not cached. A cached value went through JSON (dates are strings), so
   * use this for data that goes straight into a response.
   */
  async wrap<T>(
    namespace: CacheNamespace,
    key: string,
    load: () => Promise<T>,
  ): Promise<T> {
    const version = await this.version(namespace);
    if (!version) return load();

    const fullKey = `cache:${namespace}:${version}:${key}`;
    const cached = await this.attempt('get', () =>
      this.redis.ready?.get(fullKey),
    );
    if (cached) return JSON.parse(cached) as T;

    const pending = this.loading.get(fullKey) as Promise<T> | undefined;
    if (pending) return pending;

    const promise = this.loadAndStore(fullKey, load).finally(() =>
      this.loading.delete(fullKey),
    );
    this.loading.set(fullKey, promise);
    return promise;
  }

  /**
   * Runs `listener` after every invalidation on this backend, with or without
   * Redis. Every write to the namespace's data announces itself this way.
   */
  onInvalidate(namespace: CacheNamespace, listener: () => void) {
    this.listeners.set(namespace, [
      ...(this.listeners.get(namespace) ?? []),
      listener,
    ]);
  }

  /** Call after the write has committed, never inside its transaction. */
  async invalidate(namespace: CacheNamespace): Promise<void> {
    for (const listener of this.listeners.get(namespace) ?? []) listener();
    await this.attempt('invalidate', () =>
      this.redis.ready?.set(versionKey(namespace), randomUUID()),
    );
  }

  private async loadAndStore<T>(key: string, load: () => Promise<T>) {
    const value = await load();
    await this.attempt('set', () =>
      this.redis.ready?.set(key, JSON.stringify(value), 'EX', this.ttlSeconds),
    );
    return value;
  }

  private async version(namespace: CacheNamespace): Promise<string | null> {
    const key = versionKey(namespace);
    const current = await this.attempt('version', () =>
      this.redis.ready?.get(key),
    );
    if (current || !this.redis.ready) return current ?? null;
    // Missing (evicted or flushed): start a new one; NX lets one caller win.
    return this.attempt('version', async () => {
      await this.redis.ready?.set(key, randomUUID(), 'NX');
      return this.redis.ready?.get(key);
    });
  }

  /** A cache failure must never fail the request. */
  private async attempt<T>(
    operation: string,
    run: () => Promise<T> | undefined,
  ): Promise<T | null> {
    try {
      return (await run()) ?? null;
    } catch (error) {
      this.logger.warn({
        msg: 'cache.failed',
        operation,
        reason: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }
}
