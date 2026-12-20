import "server-only";
import { ApiHttpError, serverApiGet } from "@/lib/api/server-api";
import { CACHE_SECONDS, CACHE_TAGS } from "@/lib/cache/tags";
import { isUuid } from "@/lib/uuid";
import type { Locale } from "@/i18n/config";
import type {
  CatalogCategory,
  Coupon,
  ProductDetailView,
  ProductResponse,
  ProductReviews,
  ProductSearchQuery,
} from "@/types/api.type";

/**
 * Catalog data is public: no cookies are forwarded, so the responses go to
 * Next's Data Cache (keyed by URL, so per locale and per query) and are shared
 * by every visitor. Admin writes through the API proxy revalidate the tags;
 * stock moved by orders shows up within the revalidate period.
 *
 * `locale` defaults to the visitor's; `null` gives the original texts.
 */
const catalogCache = {
  revalidate: CACHE_SECONDS.catalog,
  tags: [CACHE_TAGS.catalog],
};

export const catalogServer = {
  search(
    query: ProductSearchQuery,
    locale?: Locale | null,
  ): Promise<ProductResponse> {
    // Free text goes to Elasticsearch (Postgres answers while it is away).
    const path = query.query ? "/elk-product/search" : "/product/search";
    return serverApiGet<ProductResponse>(path, {
      params: { ...query, isActive: true },
      locale,
      skipAuth: true,
      next: catalogCache,
    });
  },

  /** Null when the id is malformed or the product does not exist. */
  async product(id: string): Promise<ProductDetailView | null> {
    if (!isUuid(id)) return null;
    try {
      return await serverApiGet<ProductDetailView>(`/product/${id}`, {
        skipAuth: true,
        next: catalogCache,
      });
    } catch (error) {
      if (
        error instanceof ApiHttpError &&
        (error.status === 404 || error.status === 400)
      ) {
        return null;
      }
      throw error;
    }
  },

  /** First page of reviews, without the visitor's own one (no session here). */
  reviews(productId: string, limit: number): Promise<ProductReviews> {
    return serverApiGet<ProductReviews>(`/product/${productId}/reviews`, {
      params: { page: 1, limit },
      locale: null,
      skipAuth: true,
      next: catalogCache,
    });
  },

  categories(locale?: Locale | null): Promise<CatalogCategory[]> {
    return serverApiGet<CatalogCategory[]>("/category", {
      locale,
      skipAuth: true,
      next: catalogCache,
    });
  },

  /** Featured products, newest first (`limit` 1-20). */
  featured(limit: number): Promise<ProductResponse> {
    return serverApiGet<ProductResponse>("/product/featured", {
      params: { limit },
      skipAuth: true,
      next: catalogCache,
    });
  },

  /** Active coupons customers may see. Checkout re-checks every code. */
  featuredCoupons(limit = 6): Promise<Coupon[]> {
    return serverApiGet<Coupon[]>("/coupons/featured", {
      params: { limit },
      locale: null,
      skipAuth: true,
      next: { revalidate: CACHE_SECONDS.coupons, tags: [CACHE_TAGS.coupons] },
    });
  },
};
