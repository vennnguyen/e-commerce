import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { CacheService, CATALOG_CACHE } from './cache.service';
import { RedisService } from './redis.service';

/** The three commands CacheService uses, on a Map. */
const fakeRedis = () => {
  const data = new Map<string, string>();
  return {
    data,
    get: jest.fn(async (key: string) => data.get(key) ?? null),
    set: jest.fn(async (key: string, value: string, mode?: string) => {
      if (mode === 'NX' && data.has(key)) return null;
      data.set(key, value);
      return 'OK';
    }),
  };
};

const setup = (client: ReturnType<typeof fakeRedis> | null) => {
  const listeners: Array<() => void> = [];
  const redis = {
    ready: client,
    onReady: (listener: () => void) => listeners.push(listener),
  };
  const logger = { setContext: jest.fn(), warn: jest.fn() };
  const cache = new CacheService(
    redis as unknown as RedisService,
    logger as unknown as PinoLogger,
    {
      getOrThrow: () => ({ cacheTtlSeconds: 60 }),
    } as unknown as ConfigService,
  );
  return { cache, logger, reconnect: () => listeners.forEach((l) => l()) };
};

describe('CacheService', () => {
  it('loads once, then serves the cached value with a TTL', async () => {
    const client = fakeRedis();
    const { cache } = setup(client);
    const load = jest.fn().mockResolvedValue({ name: 'iPhone' });

    expect(await cache.wrap(CATALOG_CACHE, 'a', load)).toEqual({
      name: 'iPhone',
    });
    expect(await cache.wrap(CATALOG_CACHE, 'a', load)).toEqual({
      name: 'iPhone',
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(client.set).toHaveBeenLastCalledWith(
      expect.stringMatching(/:a$/),
      '{"name":"iPhone"}',
      'EX',
      60,
    );
  });

  it('loads again after an invalidation', async () => {
    const { cache } = setup(fakeRedis());
    const load = jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);

    await cache.wrap(CATALOG_CACHE, 'a', load);
    await cache.invalidate(CATALOG_CACHE);
    expect(await cache.wrap(CATALOG_CACHE, 'a', load)).toBe(2);
  });

  it('never serves a value that was read before an invalidation', async () => {
    const { cache } = setup(fakeRedis());
    let finishOldRead!: (value: string) => void;
    const oldRead = cache.wrap(
      CATALOG_CACHE,
      'a',
      () => new Promise<string>((resolve) => (finishOldRead = resolve)),
    );
    await new Promise(setImmediate);
    await cache.invalidate(CATALOG_CACHE);
    finishOldRead('old');
    await oldRead;

    expect(await cache.wrap(CATALOG_CACHE, 'a', async () => 'new')).toBe('new');
  });

  it('shares one load between concurrent misses', async () => {
    const { cache } = setup(fakeRedis());
    const load = jest.fn().mockResolvedValue('value');
    await Promise.all(
      Array.from({ length: 10 }, () => cache.wrap(CATALOG_CACHE, 'a', load)),
    );
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not cache errors', async () => {
    const { cache } = setup(fakeRedis());
    const load = jest
      .fn()
      .mockRejectedValueOnce(new Error('not found'))
      .mockResolvedValueOnce('found');
    await expect(cache.wrap(CATALOG_CACHE, 'a', load)).rejects.toThrow(
      'not found',
    );
    expect(await cache.wrap(CATALOG_CACHE, 'a', load)).toBe('found');
  });

  it('reads the source directly when Redis is away or failing', async () => {
    const load = jest.fn().mockResolvedValue('value');
    const away = setup(null);
    expect(await away.cache.wrap(CATALOG_CACHE, 'a', load)).toBe('value');
    await away.cache.invalidate(CATALOG_CACHE);

    const broken = fakeRedis();
    broken.get.mockRejectedValue(new Error('timeout'));
    broken.set.mockRejectedValue(new Error('timeout'));
    const failing = setup(broken);
    expect(await failing.cache.wrap(CATALOG_CACHE, 'a', load)).toBe('value');
    await failing.cache.invalidate(CATALOG_CACHE);
    expect(failing.logger.warn).toHaveBeenCalled();
  });

  it('starts from an empty cache on every connect', async () => {
    const { cache, reconnect } = setup(fakeRedis());
    const load = jest.fn().mockResolvedValue('value');
    await cache.wrap(CATALOG_CACHE, 'a', load);
    reconnect();
    await new Promise(setImmediate);
    await cache.wrap(CATALOG_CACHE, 'a', load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
