/**
 * Data Cache tags for public backend data fetched by server components.
 * The API proxy (`app/api/nest/[...path]/route.ts`) revalidates them after an
 * admin write, so the storefront does not wait for the time-based expiry.
 */
export const CACHE_TAGS = {
  catalog: "catalog",
  coupons: "coupons",
} as const;

/** Seconds a cached public response stays fresh before a background refetch. */
export const CACHE_SECONDS = {
  catalog: 300,
  coupons: 300,
} as const;

/** Which tags a successful write to `/api/nest/<path>` makes stale. */
export function tagsForWrite(path: string[]): string[] {
  const [first, second] = path;
  switch (first) {
    case "product":
    case "product-image":
    case "category":
    case "i18n":
    // A review changes the product's rating, which lists and pages show.
    case "reviews":
      return [CACHE_TAGS.catalog];
    case "coupons":
      // validate/apply only read; admin create/update/delete change the list.
      return second === "validate" ? [] : [CACHE_TAGS.coupons];
    // Placing or cancelling an order moves stock and coupon usage. Plain cart
    // edits do not, so they keep the cache.
    case "orders":
      return [CACHE_TAGS.catalog, CACHE_TAGS.coupons];
    case "cart":
      return second === "checkout"
        ? [CACHE_TAGS.catalog, CACHE_TAGS.coupons]
        : [];
    default:
      return [];
  }
}
