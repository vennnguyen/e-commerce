import {
  Injectable,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { AsyncResource } from 'async_hooks';
import { PinoLogger } from 'nestjs-pino';
import { CacheService, CATALOG_CACHE } from 'src/app/cache/cache.service';
import { DataSource } from 'typeorm';
import {
  ElasticsearchClient,
  ElasticsearchError,
} from './elasticsearch.client';
import {
  documentHash,
  indexDefinition,
  indexName,
  normalizeText,
  ProductDocument,
} from './product-index';

/** Writes that follow each other closely share one sync. */
const DEBOUNCE_MS = 1_000;
/** Finds what no event announced: SQL run by hand, another backend's writes. */
const RECHECK_MS = 10 * 60_000;
const RETRY_MS = 30_000;
const BATCH = 500;

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  short_description: string | null;
  price: string;
  is_active: boolean;
  category_id: string | null;
  rating_average: string;
  review_count: number;
  view_count: number;
  created_at: Date;
  names: string[] | null;
  short_descriptions: string[] | null;
  variant_skus: string[] | null;
  labels: string[] | null;
  attribute_values: string[] | null;
}

interface IndexedCategory {
  ids: string[];
  names: string[];
}

/**
 * Keeps the Elasticsearch index equal to Postgres. A sync reads the catalog,
 * compares it with the hashes stored in the index and sends only the
 * difference, so it repairs any gap (a missed write, an empty server) and
 * costs one read when nothing changed. It runs after every catalog write,
 * which all call `cache.invalidate(CATALOG_CACHE)`.
 */
@Injectable()
export class ProductIndexerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  readonly index: string;
  private synced = false;
  private stopped = false;
  private pending = false;
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  /** Timers started by a request would otherwise keep it alive and log as it. */
  private readonly background = new AsyncResource('ProductIndexer');

  constructor(
    private readonly client: ElasticsearchClient,
    private readonly dataSource: DataSource,
    private readonly logger: PinoLogger,
    cache: CacheService,
  ) {
    this.logger.setContext(ProductIndexerService.name);
    this.index = indexName(client.indexPrefix);
    if (client.configured) {
      cache.onInvalidate(CATALOG_CACHE, () => {
        if (this.pending) return;
        this.pending = true;
        // A running sync, or the retry timer while the server is away, looks
        // at `pending` by itself.
        if (this.synced && !this.running) this.schedule(DEBOUNCE_MS);
      });
    }
  }

  /** False until the first sync is done, and while Elasticsearch is away. */
  get ready(): boolean {
    return this.synced;
  }

  onApplicationBootstrap() {
    if (this.client.configured) void this.run();
  }

  /** Scripts (seed:demo, ...) end right after their last write: finish it. */
  async onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
    if (this.pending && this.synced) await this.run();
  }

  /** Called when a search failed: search Postgres until a sync succeeds. */
  reportFailure(error: unknown) {
    this.logger.warn({
      msg: 'elasticsearch.search.failed',
      reason: error instanceof Error ? error.message : String(error),
    });
    // 400 is about that one query, not about the server.
    if (error instanceof ElasticsearchError && error.status === 400) return;
    if (!this.synced) return;
    this.synced = false;
    this.schedule(RETRY_MS);
  }

  private schedule(delayMs: number) {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = this.background.runInAsyncScope(() =>
      setTimeout(() => void this.run(), delayMs),
    );
    this.timer.unref();
  }

  private run(): Promise<void> {
    this.running ??= this.syncAndReschedule().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async syncAndReschedule() {
    this.pending = false;
    try {
      const changes = await this.sync();
      if (!this.synced || changes.sent || changes.removed) {
        this.logger.info({ msg: 'elasticsearch.synced', ...changes });
      }
      this.synced = true;
    } catch (error) {
      this.synced = false;
      this.logger.warn({
        msg: 'elasticsearch.sync.failed',
        reason: error instanceof Error ? error.message : String(error),
      });
    }
    this.schedule(
      !this.synced ? RETRY_MS : this.pending ? DEBOUNCE_MS : RECHECK_MS,
    );
  }

  private async sync() {
    await this.ensureIndex();
    const stored = await this.storedHashes();
    const categories = await this.categories();
    let sent = 0;
    let total = 0;

    for await (const rows of this.productBatches()) {
      const lines: object[] = [];
      for (const row of rows) {
        const document = toDocument(row, categories);
        const hash = documentHash(document);
        total++;
        if (stored.get(row.id) !== hash) {
          lines.push({ index: { _id: row.id } }, { ...document, hash });
          sent++;
        }
        stored.delete(row.id);
      }
      await this.bulk(lines);
    }
    // What is left in the index no longer exists in Postgres.
    const gone = [...stored.keys()];
    await this.bulk(gone.map((id) => ({ delete: { _id: id } })));
    await this.client.request('POST', `/${this.index}/_refresh`);
    if (!this.synced) await this.dropOldIndexes();
    return { total, sent, removed: gone.length };
  }

  private async ensureIndex() {
    try {
      await this.client.request('GET', `/${this.index}/_settings`);
    } catch (error) {
      if (!(error instanceof ElasticsearchError) || error.status !== 404) {
        throw error;
      }
      await this.client
        .request('PUT', `/${this.index}`, indexDefinition)
        .catch((reason: ElasticsearchError) => {
          // Another backend created it at the same moment.
          if (reason.type !== 'resource_already_exists_exception') throw reason;
        });
    }
  }

  /** Indexes of earlier releases, which had another mapping. */
  private async dropOldIndexes() {
    const indexes = await this.client.request<Record<string, unknown>>(
      'GET',
      `/${this.client.indexPrefix}-products-*/_settings`,
    );
    for (const name of Object.keys(indexes)) {
      if (name !== this.index) await this.client.request('DELETE', `/${name}`);
    }
  }

  private async storedHashes(): Promise<Map<string, string>> {
    const hashes = new Map<string, string>();
    let after: unknown[] | undefined;
    do {
      const { hits } = await this.client.request<{
        hits: {
          hits: Array<{
            _id: string;
            _source: { hash: string };
            sort: unknown[];
          }>;
        };
      }>('POST', `/${this.index}/_search`, {
        size: 5000,
        _source: ['hash'],
        sort: [{ id: 'asc' }],
        search_after: after,
      });
      for (const hit of hits.hits) hashes.set(hit._id, hit._source.hash);
      after = hits.hits.at(-1)?.sort;
    } while (after);
    return hashes;
  }

  private async bulk(lines: object[]) {
    if (!lines.length) return;
    const result = await this.client.request<{
      errors: boolean;
      items: Array<Record<string, { error?: { reason?: string } }>>;
    }>('POST', `/${this.index}/_bulk`, lines);
    if (!result.errors) return;
    const failed = result.items
      .flatMap((item) => Object.values(item))
      .find((item) => item.error);
    if (failed) {
      throw new Error(`Bulk write failed: ${failed.error?.reason ?? ''}`);
    }
  }

  /** Every live category with its own and its parents' ids and names. */
  private async categories(): Promise<Map<string, IndexedCategory>> {
    const rows: Array<{
      id: string;
      parent_id: string | null;
      names: string[];
    }> = await this.dataSource.query(
      `SELECT c.id, c.parent_id,
              c.name || ARRAY(SELECT t.name FROM category_translation t
                               WHERE t.category_id = c.id ORDER BY t.locale_id)::varchar[] AS names
         FROM category c WHERE c.deleted_at IS NULL`,
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    return new Map(
      rows.map((row) => {
        const result: IndexedCategory = { ids: [], names: [] };
        let current: (typeof rows)[number] | undefined = row;
        while (current && !result.ids.includes(current.id)) {
          result.ids.push(current.id);
          result.names.push(...current.names);
          current = current.parent_id ? byId.get(current.parent_id) : undefined;
        }
        return [row.id, result];
      }),
    );
  }

  private async *productBatches(): AsyncGenerator<ProductRow[]> {
    let lastId = '00000000-0000-0000-0000-000000000000';
    for (;;) {
      const rows: ProductRow[] = await this.dataSource.query(
        `SELECT p.id, p.name, p.sku, p.short_description, p.price, p.is_active,
                p.category_id, p.rating_average, p.review_count, p.view_count,
                p.created_at,
                ARRAY(SELECT t.name FROM product_translation t
                       WHERE t.product_id = p.id ORDER BY t.locale_id) AS names,
                ARRAY(SELECT t.short_description FROM product_translation t
                       WHERE t.product_id = p.id AND t.short_description IS NOT NULL
                       ORDER BY t.locale_id) AS short_descriptions,
                ARRAY(SELECT v.sku FROM product_variant v
                       WHERE v.product_id = p.id AND v.sku IS NOT NULL
                       ORDER BY v.sku) AS variant_skus,
                ARRAY(SELECT x.label FROM (
                        SELECT v.label FROM product_option_value v
                          JOIN product_option o ON o.id = v.option_id
                         WHERE o.product_id = p.id
                        UNION
                        SELECT t.label FROM product_option_value_translation t
                          JOIN product_option_value v ON v.id = t.option_value_id
                          JOIN product_option o ON o.id = v.option_id
                         WHERE o.product_id = p.id
                        -- "Màu sắc": people write "iphone màu đen"
                        UNION
                        SELECT o.name FROM product_option o
                         WHERE o.product_id = p.id
                        UNION
                        SELECT t.name FROM product_option_translation t
                          JOIN product_option o ON o.id = t.option_id
                         WHERE o.product_id = p.id) x
                       ORDER BY x.label) AS labels,
                ARRAY(SELECT x.attr_value FROM (
                        SELECT a.attr_value FROM product_attribute a
                         WHERE a.product_id = p.id
                        UNION
                        SELECT t.attr_value FROM product_attribute_translation t
                          JOIN product_attribute a ON a.id = t.attribute_id
                         WHERE a.product_id = p.id) x
                       ORDER BY x.attr_value) AS attribute_values
           FROM product p
          WHERE p.deleted_at IS NULL AND p.id > $1
          ORDER BY p.id LIMIT ${BATCH}`,
        [lastId],
      );
      if (!rows.length) return;
      yield rows;
      lastId = rows[rows.length - 1].id;
    }
  }
}

const clean = (texts: Array<string | null>) => [
  ...new Set(texts.map((text) => normalizeText(text ?? '')).filter(Boolean)),
];

/** "Apple" or "Bluetooth" names a product; "12 giờ" or a sentence does not. */
const isKeyword = (text: string) => text.length <= 40 && !/\d/.test(text);

export function toDocument(
  row: ProductRow,
  categories: Map<string, IndexedCategory>,
): ProductDocument {
  const category = categories.get(row.category_id ?? '');
  const attributes = clean(row.attribute_values ?? []);
  return {
    id: row.id,
    names: clean([row.name, ...(row.names ?? [])]),
    categories: clean(category?.names ?? []),
    categoryIds: category?.ids ?? [],
    skus: clean([row.sku, ...(row.variant_skus ?? [])]),
    keywords: clean([...(row.labels ?? []), ...attributes.filter(isKeyword)]),
    details: clean([
      row.short_description,
      ...(row.short_descriptions ?? []),
      ...attributes,
    ]),
    name: normalizeText(row.name),
    price: Number(row.price),
    isActive: row.is_active,
    ratingAverage: Number(row.rating_average),
    reviewCount: row.review_count,
    viewCount: row.view_count,
    createdAt: new Date(row.created_at).toISOString(),
  };
}
