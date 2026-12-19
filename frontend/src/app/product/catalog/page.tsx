import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { ProductCard } from "@/components/product/product-card";
import { CatalogSortSelect } from "@/components/product/catalog-sort-select";
import { parseCatalogSort } from "@/components/product/catalog-sorts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { isUuid } from "@/lib/uuid";
import { catalogServer } from "@/services/catalog.server";
import type { CatalogCategory } from "@/types/api.type";

const PAGE_SIZE = 12;

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const t = await getTranslations("productCatalog");
  const raw = await searchParams;
  const category = first(raw.category);
  // Sort and page variants are the same listing: point them at one URL.
  const canonical =
    category && isUuid(category)
      ? `/product/catalog?category=${category}`
      : "/product/catalog";
  return {
    title: t("title"),
    alternates: { canonical },
    // Search results pages are thin, endless duplicates: keep them out.
    robots: first(raw.q) ? { index: false, follow: true } : undefined,
  };
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const raw = await searchParams;
  const q = (first(raw.q) ?? "").trim().slice(0, 100);
  const rawCategory = first(raw.category);
  const categoryId = rawCategory && isUuid(rawCategory) ? rawCategory : undefined;
  const sort = parseCatalogSort(first(raw.sort), Boolean(q));
  const page = Math.max(1, Math.floor(Number(first(raw.page)) || 1));

  const t = await getTranslations("productCatalog");
  const [result, categories] = await Promise.all([
    catalogServer.search({
      query: q || undefined,
      categoryId,
      sortBy: sort,
      page,
      limit: PAGE_SIZE,
    }),
    catalogServer.categories(),
  ]);

  const href = (changes: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = {
      q: q || undefined,
      category: categoryId,
      sort: first(raw.sort) ? sort : undefined,
      page: undefined as string | number | undefined,
      ...changes,
    };
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    const qs = params.toString();
    return qs ? `/product/catalog?${qs}` : "/product/catalog";
  };

  // A stale or hand-edited ?page= past the end: show the last page instead.
  if (result.totalPages > 0 && result.page > result.totalPages) {
    redirect(href({ page: result.totalPages }));
  }

  const start = result.total === 0 ? 0 : (result.page - 1) * result.limit + 1;
  const end = Math.min(result.page * result.limit, result.total);

  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("results", { start, end, total: result.total })}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <form action="/product/catalog" className="flex gap-2" role="search">
            {categoryId && (
              <input type="hidden" name="category" value={categoryId} />
            )}
            <Input
              name="q"
              defaultValue={q}
              placeholder={t("searchPlaceholder")}
              maxLength={100}
              className="w-full sm:w-64"
              aria-label={t("search")}
            />
            <Button type="submit" size="icon" aria-label={t("search")}>
              <Search className="h-4 w-4" />
            </Button>
          </form>
          <CatalogSortSelect value={sort} hasQuery={Boolean(q)} />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <aside aria-label={t("category")}>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">
            {t("category")}
          </h2>
          <CategoryList
            categories={categories}
            activeId={categoryId}
            allLabel={t("allCategories")}
            hrefFor={(id) => href({ category: id })}
          />
        </aside>

        <section>
          {result.products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center text-muted-foreground">
              {t("noProducts")}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {result.products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  preload={index < 4}
                />
              ))}
            </div>
          )}

          {result.totalPages > 1 && (
            <nav
              className="mt-8 flex items-center justify-center gap-4"
              aria-label={t("pagination")}
            >
              <PageLink
                href={href({ page: result.page - 1 })}
                disabled={result.page <= 1}
                label={t("prevPage")}
              >
                <ChevronLeft className="h-4 w-4" />
              </PageLink>
              <span className="text-sm text-muted-foreground">
                {t("pageInfo", { page: result.page, total: result.totalPages })}
              </span>
              <PageLink
                href={href({ page: result.page + 1 })}
                disabled={result.page >= result.totalPages}
                label={t("nextPage")}
              >
                <ChevronRight className="h-4 w-4" />
              </PageLink>
            </nav>
          )}
        </section>
      </div>
    </main>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className =
    "flex h-9 w-9 items-center justify-center rounded-full border border-border";
  if (disabled) {
    return (
      <span aria-disabled className={cn(className, "opacity-40")}>
        <span className="sr-only">{label}</span>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={cn(className, "hover:border-primary hover:text-primary")} aria-label={label}>
      {children}
    </Link>
  );
}

function CategoryList({
  categories,
  activeId,
  allLabel,
  hrefFor,
}: {
  categories: CatalogCategory[];
  activeId: string | undefined;
  allLabel: string;
  hrefFor: (id: string | undefined) => string;
}) {
  const ids = new Set(categories.map((c) => c.id));
  // A child whose parent is inactive (not listed) is shown at the top level.
  const roots = categories.filter((c) => !c.parentId || !ids.has(c.parentId));
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  const item = (id: string | undefined, label: string, depth: number) => (
    <li key={id ?? "all"}>
      <Link
        href={hrefFor(id)}
        className={cn(
          "block rounded-lg px-3 py-1.5 text-sm transition-colors",
          depth > 0 && "pl-6",
          activeId === id
            ? "bg-primary/10 font-semibold text-primary"
            : "text-foreground/80 hover:bg-secondary hover:text-primary",
        )}
      >
        {label}
      </Link>
    </li>
  );

  return (
    <ul className="flex gap-1 overflow-x-auto lg:flex-col">
      {item(undefined, allLabel, 0)}
      {roots.flatMap((root) => [
        item(root.id, root.name, 0),
        ...childrenOf(root.id).map((child) => item(child.id, child.name, 1)),
      ])}
    </ul>
  );
}
