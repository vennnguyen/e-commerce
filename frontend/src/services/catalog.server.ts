import "server-only";
import { ApiHttpError, serverApiGet } from "@/lib/api/server-api";
import { isUuid } from "@/lib/uuid";
import type {
  CatalogCategory,
  ProductDetailView,
  ProductResponse,
  ProductSearchQuery,
} from "@/types/api.type";

/** Catalog data is public: no cookies are forwarded. */
export const catalogServer = {
  search(query: ProductSearchQuery): Promise<ProductResponse> {
    return serverApiGet<ProductResponse>("/product/search", {
      params: { ...query, isActive: true },
      locale: null,
      skipAuth: true,
    });
  },

  /** Null when the id is malformed or the product does not exist. */
  async product(id: string): Promise<ProductDetailView | null> {
    if (!isUuid(id)) return null;
    try {
      return await serverApiGet<ProductDetailView>(`/product/${id}`, {
        skipAuth: true,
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

  categories(): Promise<CatalogCategory[]> {
    return serverApiGet<CatalogCategory[]>("/category", { skipAuth: true });
  },
};
