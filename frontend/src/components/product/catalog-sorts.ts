/** `sortBy` values of `GET /product/search`, in menu order. */
export const CATALOG_SORTS = [
  "created_desc",
  "relevance",
  "price_asc",
  "price_desc",
  "popular",
  "rating_desc",
  "name_asc",
  "name_desc",
] as const;

export type CatalogSort = (typeof CATALOG_SORTS)[number];

export function parseCatalogSort(
  value: string | undefined,
  hasQuery: boolean,
): CatalogSort {
  const sort = CATALOG_SORTS.find((s) => s === value);
  if (sort && (hasQuery || sort !== "relevance")) return sort;
  return hasQuery ? "relevance" : "created_desc";
}
