import { PinoLogger } from 'nestjs-pino';
import { CacheService } from 'src/app/cache/cache.service';
import { DataSource } from 'typeorm';
import {
  ElasticsearchClient,
  ElasticsearchError,
} from './elasticsearch.client';
import { documentHash, indexName } from './product-index';
import { ProductIndexerService, toDocument } from './product-indexer.service';

type Row = Parameters<typeof toDocument>[0];

const row = (id: string, extra: Partial<Row> = {}): Row => ({
  id,
  name: `Điện thoại ${id}`,
  sku: `SKU-${id}`,
  short_description: 'Pin 12 giờ',
  price: '1000.00',
  is_active: true,
  category_id: 'phone',
  rating_average: '4.50',
  review_count: 2,
  view_count: 5,
  created_at: new Date('2026-01-01T00:00:00Z'),
  names: [`Phone ${id}`],
  short_descriptions: [],
  variant_skus: ['V1'],
  labels: ['Đen', 'Black'],
  attribute_values: ['Apple', '12 giờ'],
  ...extra,
});
const CATEGORIES = new Map([
  ['phone', { ids: ['phone', 'root'], names: ['iPhone', 'Điện thoại'] }],
]);

/** An Elasticsearch that only remembers documents. */
function fakeServer(configured = true) {
  const documents = new Map<string, { hash: string }>();
  const state = { down: false, indexes: new Set<string>(), writes: 0 };
  const request = jest.fn(
    async (method: string, path: string, body?: unknown) => {
      if (state.down) throw new ElasticsearchError('ECONNREFUSED');
      const [, index, action] = path.split('/');
      if (index.includes('*')) {
        return Object.fromEntries([...state.indexes].map((i) => [i, {}]));
      }
      if (method === 'PUT') return void state.indexes.add(index);
      if (method === 'DELETE') return void state.indexes.delete(index);
      if (!state.indexes.has(index)) {
        throw new ElasticsearchError('no such index', 404);
      }
      if (action === '_search') {
        const { search_after } = body as { search_after?: unknown };
        const all = [...documents].map(([_id, { hash }]) => ({
          _id,
          _source: { hash },
          sort: [_id],
        }));
        return { hits: { hits: search_after ? [] : all } };
      }
      if (action === '_bulk') {
        const lines = body as Array<Record<string, { _id: string }>>;
        for (let i = 0; i < lines.length; i++) {
          state.writes++;
          const { index: put, delete: remove } = lines[i];
          if (remove) documents.delete(remove._id);
          if (put) documents.set(put._id, lines[++i] as never);
        }
        return { errors: false, items: [] };
      }
      return {};
    },
  );
  const client = { configured, indexPrefix: 'shop', request };
  return { client, documents, state };
}

const setup = (configured = true) => {
  const server = fakeServer(configured);
  const rows = { current: [row('a'), row('b')] };
  const dataSource = {
    query: jest.fn(async (sql: string, params?: string[]) => {
      if (sql.includes('FROM category c')) {
        return [
          { id: 'phone', parent_id: 'root', names: ['iPhone'] },
          { id: 'root', parent_id: null, names: ['Điện thoại'] },
        ];
      }
      return params?.[0].startsWith('0') ? rows.current : [];
    }),
  };
  let changed: () => void = jest.fn();
  const cache = {
    onInvalidate: jest.fn((_: string, l: () => void) => (changed = l)),
  };
  const logger = { setContext: jest.fn(), info: jest.fn(), warn: jest.fn() };
  const indexer = new ProductIndexerService(
    server.client as unknown as ElasticsearchClient,
    dataSource as unknown as DataSource,
    logger as unknown as PinoLogger,
    cache as unknown as CacheService,
  );
  return {
    ...server,
    rows,
    dataSource,
    cache,
    indexer,
    write: () => changed(),
  };
};

describe('ProductIndexerService', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] }),
  );
  afterEach(() => jest.useRealTimers());

  const pass = async (ms: number) => {
    await jest.advanceTimersByTimeAsync(ms);
    for (let i = 0; i < 5; i++) await new Promise(setImmediate);
  };

  it('builds the index, then sends only what changed', async () => {
    const { indexer, documents, state, rows, write } = setup();
    expect(indexer.ready).toBe(false);
    indexer.onApplicationBootstrap();
    await pass(0);
    expect(indexer.ready).toBe(true);
    expect([...documents.keys()]).toEqual(['a', 'b']);

    state.writes = 0;
    rows.current = [row('b', { price: '2000.00' }), row('c')];
    write();
    write();
    await pass(1_000);
    expect([...documents.keys()].sort()).toEqual(['b', 'c']);
    // b changed, c is new, a is gone.
    expect(state.writes).toBe(3);

    state.writes = 0;
    write();
    await pass(1_000);
    expect(state.writes).toBe(0);
  });

  it('drops the index of an earlier mapping', async () => {
    const { indexer, state } = setup();
    state.indexes.add('shop-products-old');
    indexer.onApplicationBootstrap();
    await pass(0);
    expect([...state.indexes]).toEqual([indexName('shop')]);
  });

  it('is not ready while the server is away, and catches up after', async () => {
    const { indexer, documents, state, rows, write } = setup();
    indexer.onApplicationBootstrap();
    await pass(0);

    state.down = true;
    indexer.reportFailure(new ElasticsearchError('ECONNREFUSED'));
    expect(indexer.ready).toBe(false);
    rows.current = [row('c')];
    write();
    await pass(30_000);
    expect(indexer.ready).toBe(false);

    state.down = false;
    await pass(30_000);
    expect(indexer.ready).toBe(true);
    expect([...documents.keys()]).toEqual(['c']);
  });

  it('stays in use when only one query was refused', async () => {
    const { indexer } = setup();
    indexer.onApplicationBootstrap();
    await pass(0);
    indexer.reportFailure(new ElasticsearchError('too many clauses', 400));
    expect(indexer.ready).toBe(true);
  });

  it('finishes a waiting sync before the process ends', async () => {
    const { indexer, documents, rows, write } = setup();
    indexer.onApplicationBootstrap();
    await pass(0);
    rows.current = [row('z')];
    write();
    await indexer.onModuleDestroy();
    expect([...documents.keys()]).toEqual(['z']);
  });

  it('does nothing when it is not configured', async () => {
    const { indexer, client, cache, dataSource } = setup(false);
    indexer.onApplicationBootstrap();
    await pass(60_000);
    expect(indexer.ready).toBe(false);
    expect(client.request).not.toHaveBeenCalled();
    expect(dataSource.query).not.toHaveBeenCalled();
    expect(cache.onInvalidate).not.toHaveBeenCalled();
  });
});

describe('toDocument', () => {
  it('collects every language, the parent categories and the naming words', () => {
    expect(toDocument(row('a'), CATEGORIES)).toMatchObject({
      names: ['Điện thoại a', 'Phone a'],
      categories: ['iPhone', 'Điện thoại'],
      categoryIds: ['phone', 'root'],
      skus: ['SKU-a', 'V1'],
      keywords: ['Đen', 'Black', 'Apple'],
      details: ['Pin 12 giờ', 'Apple', '12 giờ'],
      price: 1000,
      ratingAverage: 4.5,
    });
  });

  it('composes Vietnamese letters typed as separate marks', () => {
    const name = 'Điện thoại'.normalize('NFD');
    expect(toDocument(row('a', { name }), CATEGORIES).name).toBe('Điện thoại');
  });

  it('hashes views only each time they double', () => {
    const hash = (view_count: number) =>
      documentHash(toDocument(row('a', { view_count }), CATEGORIES));
    expect(hash(5)).toBe(hash(6));
    expect(hash(5)).not.toBe(hash(7));
  });
});
