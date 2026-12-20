import type { MetadataRoute } from "next";
import { INFO_PAGES } from "@/components/support/support-pages";
import { absoluteUrl } from "@/lib/site";
import { catalogServer } from "@/services/catalog.server";

/** Rebuilt in the background at most hourly (it is prerendered otherwise). */
export const revalidate = 3600;

const PAGE_SIZE = 100;
/** Stops a runaway loop; 50 pages is 5,000 products. */
const MAX_PAGES = 50;

async function productIds(): Promise<string[]> {
  const ids: string[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    // No locale: reading the cookie would make the sitemap dynamic.
    const result = await catalogServer.search({ page, limit: PAGE_SIZE }, null);
    ids.push(...result.products.map((product) => product.id));
    if (page >= result.totalPages) break;
  }
  return ids;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    {
      url: absoluteUrl("/product/catalog"),
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...["/support", ...Object.values(INFO_PAGES).map(({ path }) => path)].map((path) => ({
      url: absoluteUrl(path),
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];

  // Without the backend (e.g. at build time in CI) the sitemap still lists
  // the fixed pages; the next revalidation adds the products.
  const [ids, categories] = await Promise.all([
    productIds().catch(() => []),
    catalogServer.categories(null).catch(() => []),
  ]);

  return [
    ...pages,
    ...categories.map((category) => ({
      url: absoluteUrl(`/product/catalog?category=${category.id}`),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...ids.map((id) => ({
      url: absoluteUrl(`/product/${id}`),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
