/**
 * Tập trung tất cả cache key ở một chỗ để dễ invalidate.
 * Key thực tế trong Redis = REDIS_KEY_PREFIX + key bên dưới (vd: "ecom:product:detail:<id>").
 */
export const CacheKeys = {
  session: (tokenHash: string) => `session:${tokenHash}`,

  category: {
    namespace: 'category:',
    list: () => 'category:list',
    detail: (id: string) => `category:detail:${id}`,
  },

  product: {
    namespace: 'product:',
    detail: (id: string) => `product:detail:${id}`,
    featured: (limit: number) => `product:featured:${limit}`,
    landing: (limit: number) => `product:landing:${limit}`,
    suggest: (query: string, size: number) =>
      `product:suggest:${size}:${query}`,
    search: (paramsHash: string) => `product:search:${paramsHash}`,
  },
} as const;

/** TTL (giây) cho từng loại dữ liệu */
export const CacheTtl = {
  // Session ngắn để khi logout / đổi role thì tối đa 60s là backend thấy
  session: 60,
  categoryList: 600,
  categoryDetail: 600,
  productDetail: 300,
  productList: 300,
  productSuggest: 300,
  productSearch: 60,
} as const;
