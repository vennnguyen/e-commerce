import { SortBy } from 'src/app/product/dto/search-product.dto';
import { ProductSearchService } from 'src/app/product/product-search.service';
import {
  ElasticsearchClient,
  ElasticsearchError,
} from './elasticsearch.client';
import { ElkProductService } from './elk-product.service';
import { ProductIndexerService } from './product-indexer.service';

const product = (id: string) => ({
  id,
  name: `Product ${id}`,
  slug: id,
  price: 1,
  imageUrl: null,
  stockQuantity: 3,
});

const levels = (words: number, details: number, typos: number) => ({
  aggregations: {
    levels: {
      buckets: {
        words: { doc_count: words },
        details: { doc_count: details },
        typos: { doc_count: typos },
      },
    },
  },
});
const hits = (total: number, ...ids: string[]) => ({
  hits: { total: { value: total }, hits: ids.map((_id) => ({ _id })) },
});

const setup = (ready = true) => {
  const request = jest.fn();
  const indexer = { ready, index: 'idx', reportFailure: jest.fn() };
  const products = {
    findByIds: jest.fn(async (ids: string[]) => ids.map(product)),
    searchProducts: jest.fn(async () => ({ products: [product('db')] })),
  };
  const service = new ElkProductService(
    { request } as unknown as ElasticsearchClient,
    indexer as unknown as ProductIndexerService,
    products as unknown as ProductSearchService,
  );
  return { service, request, indexer, products };
};

describe('ElkProductService', () => {
  it('reads the matched products from Postgres, in the order of the index', async () => {
    const { service, request, products } = setup();
    request
      .mockResolvedValueOnce(levels(5, 9, 9))
      .mockResolvedValueOnce(hits(5, 'b', 'a'));

    const result = await service.search(' iphone ', {
      page: 2,
      limit: 2,
      locale: 'en',
    });

    expect(products.findByIds).toHaveBeenCalledWith(['b', 'a'], true, 'en');
    expect(result.products.map((p) => p.id)).toEqual(['b', 'a']);
    expect(result).toMatchObject({
      total: 5,
      page: 2,
      limit: 2,
      totalPages: 3,
    });
    expect(request.mock.calls[1][2]).toMatchObject({ from: 2, size: 2 });
  });

  it('forgives typos only when nothing matches exactly', async () => {
    const { service, request } = setup();
    request
      .mockResolvedValueOnce(levels(0, 0, 4))
      .mockResolvedValueOnce(hits(4, 'a'))
      .mockResolvedValueOnce(levels(1, 1, 4))
      .mockResolvedValueOnce(hits(1, 'a'));

    await service.search('samsng');
    expect(JSON.stringify(request.mock.calls[1][2])).toContain('fuzziness');
    await service.search('samsung');
    expect(JSON.stringify(request.mock.calls[3][2])).not.toContain('fuzziness');
  });

  it('answers an unknown word with an empty page and no second request', async () => {
    const { service, request } = setup();
    request.mockResolvedValueOnce(levels(0, 0, 0));
    expect(await service.search('zzz')).toMatchObject({
      products: [],
      total: 0,
      totalPages: 0,
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('does not ask for pages past the limit of Elasticsearch', async () => {
    const { service, request } = setup();
    request
      .mockResolvedValueOnce(levels(1, 1, 1))
      .mockResolvedValueOnce(hits(1));
    await service.search('iphone', { page: 1000, limit: 100 });
    expect(request.mock.calls[1][2]).toMatchObject({ from: 0, size: 0 });
  });

  it.each([
    ['there is no query', true, '  '],
    ['the index is not ready', false, 'iphone'],
  ])('uses Postgres when %s', async (_name, ready, query) => {
    const { service, request, products } = setup(ready);
    const options = { sortBy: SortBy.PRICE_ASC };
    await service.search(query, options);
    expect(request).not.toHaveBeenCalled();
    expect(products.searchProducts).toHaveBeenCalledWith(query.trim(), options);
  });

  it('falls back to Postgres and reports the failure when a search fails', async () => {
    const { service, request, indexer } = setup();
    const error = new ElasticsearchError('ECONNREFUSED');
    request.mockRejectedValue(error);
    const result = await service.search('iphone');
    expect(result.products[0].id).toBe('db');
    expect(indexer.reportFailure).toHaveBeenCalledWith(error);
  });

  it('suggests only what the search box shows', async () => {
    const { service, request } = setup();
    request
      .mockResolvedValueOnce(levels(1, 1, 1))
      .mockResolvedValueOnce(hits(1, 'a'));
    expect(await service.suggest('ip')).toEqual([
      { id: 'a', name: 'Product a', slug: 'a', price: 1, imageUrl: null },
    ]);
    expect(await service.suggest('  ')).toEqual([]);
  });
});
