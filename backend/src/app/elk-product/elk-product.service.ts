import { Injectable } from '@nestjs/common';
import { SortBy } from 'src/app/product/dto/search-product.dto';
import {
  ProductSearchService,
  SearchOptions,
  SearchResult,
} from 'src/app/product/product-search.service';
import { ElasticsearchClient } from './elasticsearch.client';
import {
  levelsQuery,
  MATCH_LEVELS,
  MatchLevel,
  normalizeText,
  productQuery,
} from './product-index';
import { ProductIndexerService } from './product-indexer.service';

const TIMEOUT_MS = 2_000;
const MAX_QUERY_LENGTH = 200;
/** Elasticsearch refuses to page further than this. */
const MAX_WINDOW = 10_000;

export interface ProductSuggestion {
  id: string;
  name: string;
  slug: string;
  price: number;
  imageUrl: string | null;
}

/**
 * Free-text product search on Elasticsearch. Listings without a query, and
 * every search while Elasticsearch is off or away, are answered by Postgres
 * (`ProductSearchService`) in the same shape.
 */
@Injectable()
export class ElkProductService {
  constructor(
    private readonly client: ElasticsearchClient,
    private readonly indexer: ProductIndexerService,
    private readonly products: ProductSearchService,
  ) {}

  async search(
    rawQuery: string | undefined,
    options: SearchOptions = {},
  ): Promise<SearchResult> {
    const query = normalizeText(rawQuery ?? '').slice(0, MAX_QUERY_LENGTH);
    if (query && this.indexer.ready) {
      try {
        return await this.searchIndex(query, options);
      } catch (error) {
        this.indexer.reportFailure(error);
      }
    }
    return this.products.searchProducts(query, options);
  }

  async suggest(
    query: string,
    size = 5,
    locale?: string,
  ): Promise<ProductSuggestion[]> {
    if (!query.trim()) return [];
    const { products } = await this.search(query, { limit: size, locale });
    return products.map(({ id, name, slug, price, imageUrl }) => ({
      id,
      name,
      slug,
      price,
      imageUrl,
    }));
  }

  private async searchIndex(
    query: string,
    {
      page = 1,
      limit = 20,
      sortBy = SortBy.RELEVANCE,
      isActive = true,
      categoryId,
      minPrice,
      maxPrice,
      locale,
    }: SearchOptions,
  ): Promise<SearchResult> {
    const result = (ids: string[], total: number) =>
      this.products.findByIds(ids, isActive, locale).then((products) => ({
        products,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      }));

    const level = await this.matchLevel(query, isActive);
    if (!level) return result([], 0);

    const beyondWindow = page * limit > MAX_WINDOW;
    const { hits } = await this.post<{
      hits: { total: { value: number }; hits: Array<{ _id: string }> };
    }>(
      productQuery(
        query,
        level,
        { isActive, categoryId, minPrice, maxPrice },
        beyondWindow ? { page: 1, limit: 0, sortBy } : { page, limit, sortBy },
      ),
    );
    return result(
      hits.hits.map((hit) => hit._id),
      hits.total.value,
    );
  }

  /** The strictest way of matching that finds something, null when none does. */
  private async matchLevel(
    query: string,
    isActive: boolean,
  ): Promise<MatchLevel | null> {
    const { aggregations } = await this.post<{
      aggregations: {
        levels: { buckets: Record<MatchLevel, { doc_count: number }> };
      };
    }>(levelsQuery(query, isActive));
    const { buckets } = aggregations.levels;
    return MATCH_LEVELS.find((level) => buckets[level].doc_count > 0) ?? null;
  }

  private post<T>(body: object): Promise<T> {
    return this.client.request<T>(
      'POST',
      `/${this.indexer.index}/_search`,
      body,
      TIMEOUT_MS,
    );
  }
}
