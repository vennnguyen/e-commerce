import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Redis } from 'ioredis';
import { PinoLogger } from 'nestjs-pino';
import { REDIS_CONFIG, RedisConfig } from './redis.config';
import { REDIS_CLIENT } from './redis.constants';

/**
 * Wrapper cho Redis theo kiểu "fail-open":
 * nếu Redis chết / chưa kết nối thì mọi hàm đọc trả về null (cache miss),
 * mọi hàm ghi bị bỏ qua → request vẫn chạy bình thường bằng DB.
 */
@Injectable()
export class CacheService {
  private readonly prefix: string;
  private readonly defaultTtl: number;

  constructor(
    @Optional()
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis | null,
    config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(CacheService.name);
    const cfg = config.getOrThrow<RedisConfig>(REDIS_CONFIG);
    this.prefix = cfg.keyPrefix;
    this.defaultTtl = cfg.defaultTtlSeconds;
  }

  /** Trả về client khi Redis đang sẵn sàng, ngược lại null */
  private get client(): Redis | null {
    return this.redis && this.redis.status === 'ready' ? this.redis : null;
  }

  get isAvailable(): boolean {
    return this.client !== null;
  }

  private k(key: string): string {
    return `${this.prefix}${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    const client = this.client;
    if (!client) return null;
    try {
      const raw = await client.get(this.k(key));
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch (err) {
      this.logger.warn({ msg: 'cache.get_failed', key, err: String(err) });
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const client = this.client;
    if (!client || value === undefined) return;
    const ttl = Math.floor(ttlSeconds ?? this.defaultTtl);
    if (ttl <= 0) return;
    try {
      await client.set(this.k(key), JSON.stringify(value), 'EX', ttl);
    } catch (err) {
      this.logger.warn({ msg: 'cache.set_failed', key, err: String(err) });
    }
  }

  async del(...keys: string[]): Promise<void> {
    const client = this.client;
    if (!client || keys.length === 0) return;
    try {
      await client.unlink(...keys.map((key) => this.k(key)));
    } catch (err) {
      this.logger.warn({ msg: 'cache.del_failed', keys, err: String(err) });
    }
  }

  /** Xóa tất cả key bắt đầu bằng `namespace` (dùng SCAN, không block Redis như KEYS). */
  async delByPrefix(namespace: string): Promise<void> {
    const client = this.client;
    if (!client) return;
    try {
      const stream = client.scanStream({
        match: `${this.prefix}${namespace}*`,
        count: 200,
      });
      for await (const batch of stream as AsyncIterable<string[]>) {
        if (batch.length > 0) {
          await client.unlink(...batch);
        }
      }
    } catch (err) {
      this.logger.warn({
        msg: 'cache.del_prefix_failed',
        namespace,
        err: String(err),
      });
    }
  }

  /**
   * Cache-aside: có trong cache thì trả về, không thì gọi `loader`, lưu kết quả rồi trả về.
   * Kết quả null/undefined không được cache.
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const fresh = await loader();
    if (fresh !== null && fresh !== undefined) {
      await this.set(key, fresh, ttlSeconds);
    }
    return fresh;
  }
}
